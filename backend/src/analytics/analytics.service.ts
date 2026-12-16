import { BadRequestException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ScopeService } from '../scope/scope.module';
import { SettingsService, RevenueDateMode } from '../settings/settings-core.module';
import { AuthUser, DateRange } from '../common/types';
import {
  daysBetween,
  formatDateOnly,
  localDateString,
  parseDateOnly,
  startOfDayVN,
  endExclusiveVN,
  monthsOfYear,
  todayVN,
} from '../common/utils/date.util';
import { AnalyticsQueryDto } from './dto';

export interface PeriodInfo {
  id: string;
  kpiYearId: string;
  name: string;
  startDate: Date;
  endDate: Date;
  targetAmount: Prisma.Decimal;
  status: 'OPEN' | 'CLOSED';
}

export interface AnalyticsContext {
  range: DateRange;
  mode: RevenueDateMode;
  periods: PeriodInfo[];
  year: number;
  kpi: { amount: number; assigned: boolean };
}

export interface RevenueRow {
  id: string;
  customerId: string;
  customerCode: string;
  customerName: string;
  phone: string | null;
  customerEmployeeId: string;
  employeeId: string;
  employeeCode: string;
  employeeName: string;
  levelId: string | null;
  levelCode: string | null;
  levelName: string | null;
  levelColor: string | null;
  course: string | null;
  educationType: string | null;
  amount: number;
  paidAt: string;
  revenueDate: string | null;
  attributionDate: string;
  method: string | null;
  note: string | null;
  registeredAt: string;
  customerStatus: string;
}

@Injectable()
export class AnalyticsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly scope: ScopeService,
    private readonly settings: SettingsService,
  ) {}

  async resolveContext(query: AnalyticsQueryDto, user: AuthUser): Promise<AnalyticsContext> {
    let from: string;
    let to: string;
    let label: string;
    let periodId: string | undefined;
    let year = query.year ?? Number(todayVN().slice(0, 4));

    if (query.periodId) {
      const period = await this.prisma.kpiPeriod.findUnique({
        where: { id: query.periodId },
        include: { kpiYear: true },
      });
      if (!period) throw new BadRequestException('Kỳ KPI không tồn tại');
      from = formatDateOnly(period.startDate)!;
      to = formatDateOnly(period.endDate)!;
      year = period.kpiYear.year;
      label = `${period.name} (${this.formatRange(from, to)})`;
      periodId = period.id;
    } else if (query.from && query.to) {
      if (query.from > query.to) throw new BadRequestException('Ngày bắt đầu không được sau ngày kết thúc');
      from = query.from;
      to = query.to;
      label = this.formatRange(from, to);
      year = Number(from.slice(0, 4));
    } else {
      from = `${year}-01-01`;
      to = `${year}-12-31`;
      label = `Năm ${year}`;
    }

    const periods = await this.findPeriodsForRange(from, to, periodId ? undefined : query.year);
    const kpi = await this.computeKpi(query, periods, { from, to, year, periodId });

    return {
      range: { from, to, label, year, periodId },
      mode: await this.settings.getRevenueDateMode(),
      periods,
      year,
      kpi,
    };
  }

  private formatRange(from: string, to: string): string {
    const [fy, fm, fd] = from.split('-');
    const [ty, tm, td] = to.split('-');
    return `${fd}/${fm}/${fy} → ${td}/${tm}/${ty}`;
  }

  private findPeriodsForRange(from: string, to: string, year?: number) {
    return this.prisma.kpiPeriod.findMany({
      where: {
        startDate: { lte: parseDateOnly(to) },
        endDate: { gte: parseDateOnly(from) },
        ...(year ? { kpiYear: { year } } : {}),
      },
      include: { kpiYear: { select: { year: true } } },
      orderBy: { startDate: 'asc' },
    });
  }

  private async computeKpi(
    query: AnalyticsQueryDto,
    periods: PeriodInfo[],
    range: { from: string; to: string; year: number; periodId?: string },
  ): Promise<{ amount: number; assigned: boolean }> {
    if (query.employeeId || query.teamId) {
      const targets = await this.prisma.kpiTarget.findMany({
        where: {
          periodId: { in: periods.map((p) => p.id) },
          ...(query.employeeId ? { employeeId: query.employeeId } : {}),
          ...(query.teamId ? { teamId: query.teamId } : {}),
        },
        select: { amount: true },
      });
      return {
        amount: targets.reduce((sum, t) => sum + Number(t.amount), 0),
        assigned: targets.length > 0,
      };
    }

    if (range.periodId) {
      const period = periods.find((p) => p.id === range.periodId);
      return { amount: period ? Number(period.targetAmount) : 0, assigned: !!period };
    }

    const isFullYear = range.from === `${range.year}-01-01` && range.to === `${range.year}-12-31`;
    if (isFullYear) {
      const kpiYear = await this.prisma.kpiYear.findUnique({ where: { year: range.year } });
      if (kpiYear) return { amount: Number(kpiYear.totalTarget), assigned: true };
      return {
        amount: periods.reduce((sum, p) => sum + Number(p.targetAmount), 0),
        assigned: periods.length > 0,
      };
    }

    const contained = periods.filter(
      (p) => formatDateOnly(p.startDate)! >= range.from && formatDateOnly(p.endDate)! <= range.to,
    );
    return {
      amount: contained.reduce((sum, p) => sum + Number(p.targetAmount), 0),
      assigned: contained.length > 0,
    };
  }

  private async buildRows(query: AnalyticsQueryDto, user: AuthUser, from: string, to: string) {
    const mode = await this.settings.getRevenueDateMode();
    const scopeIds = await this.scope.getAccessibleEmployeeIds(user);

    const customerWhere: Prisma.CustomerWhereInput = {
      ...(scopeIds !== null ? { employeeId: { in: scopeIds } } : {}),
      ...(query.educationType ? { educationType: query.educationType } : {}),
      ...(query.course ? { course: query.course } : {}),
      ...(query.levelId ? { consultationLevelId: query.levelId } : {}),
      ...(query.levelCode ? { consultationLevel: { code: query.levelCode } } : {}),
    };

    const where: Prisma.PaymentWhereInput = {
      status: 'VALID',
      ...(query.employeeId ? { employeeId: query.employeeId } : {}),
      ...(query.teamId
        ? { employee: { teamAssignments: { some: { teamId: query.teamId } } } }
        : {}),
    };

    if (mode === 'PAYMENT_DATE') {
      where.customer = customerWhere;
      where.paidAt = { gte: startOfDayVN(from), lt: endExclusiveVN(to) };
    } else {
      where.OR = [
        { customer: { ...customerWhere, revenueDate: { gte: parseDateOnly(from), lte: parseDateOnly(to) } } },
        {
          customer: { ...customerWhere, revenueDate: null },
          paidAt: { gte: startOfDayVN(from), lt: endExclusiveVN(to) },
        },
      ];
    }

    const payments = await this.prisma.payment.findMany({
      where,
      include: {
        customer: {
          select: {
            id: true,
            code: true,
            fullName: true,
            phone: true,
            employeeId: true,
            revenueDate: true,
            registeredAt: true,
            course: true,
            educationType: true,
            status: true,
            consultationLevel: { select: { id: true, code: true, name: true, color: true } },
          },
        },
        employee: { select: { id: true, code: true, fullName: true } },
      },
      orderBy: { paidAt: 'asc' },
    });

    const rows: RevenueRow[] = payments.map((p) => {
      const customerRevenue = formatDateOnly(p.customer.revenueDate);
      const paymentRevenue = formatDateOnly(p.revenueDate);
      const attribution =
        mode === 'CUSTOMER_DATE'
          ? customerRevenue ?? paymentRevenue ?? localDateString(p.paidAt)
          : paymentRevenue ?? localDateString(p.paidAt);
      return {
        id: p.id,
        customerId: p.customer.id,
        customerCode: p.customer.code,
        customerName: p.customer.fullName,
        phone: p.customer.phone,
        customerEmployeeId: p.customer.employeeId,
        employeeId: p.employee.id,
        employeeCode: p.employee.code,
        employeeName: p.employee.fullName,
        levelId: p.customer.consultationLevel?.id ?? null,
        levelCode: p.customer.consultationLevel?.code ?? null,
        levelName: p.customer.consultationLevel?.name ?? null,
        levelColor: p.customer.consultationLevel?.color ?? null,
        course: p.customer.course,
        educationType: p.customer.educationType,
        amount: Number(p.amount),
        paidAt: localDateString(p.paidAt),
        revenueDate: paymentRevenue,
        attributionDate: attribution,
        method: p.method,
        note: p.note,
        registeredAt: formatDateOnly(p.customer.registeredAt)!,
        customerStatus: p.customer.status,
      };
    });

    return { rows, mode };
  }

  async getRows(query: AnalyticsQueryDto, user: AuthUser, range?: { from: string; to: string }) {
    const ctx = range ? null : await this.resolveContext(query, user);
    const from = range?.from ?? ctx!.range.from;
    const to = range?.to ?? ctx!.range.to;
    return (await this.buildRows(query, user, from, to)).rows;
  }

  async summary(query: AnalyticsQueryDto, user: AuthUser) {
    const ctx = await this.resolveContext(query, user);
    const { rows } = await this.buildRows(query, user, ctx.range.from, ctx.range.to);

    const yearFrom = `${ctx.year}-01-01`;
    const yearTo = `${ctx.year}-12-31`;
    const yearRows =
      ctx.range.from === yearFrom && ctx.range.to === yearTo
        ? rows
        : (await this.buildRows(query, user, yearFrom, yearTo)).rows;

    const totalRevenue = rows.reduce((s, r) => s + r.amount, 0);
    const paymentCount = rows.length;
    const customerMap = new Map<string, { row: RevenueRow; revenue: number }>();
    for (const row of rows) {
      const current = customerMap.get(row.customerId);
      if (current) current.revenue += row.amount;
      else customerMap.set(row.customerId, { row, revenue: row.amount });
    }

    const employeeInfo = new Map<
      string,
      { employeeId: string; employeeCode: string; employeeName: string; revenue: number; customers: Set<string> }
    >();
    for (const row of rows) {
      const entry = employeeInfo.get(row.employeeId) ?? {
        employeeId: row.employeeId,
        employeeCode: row.employeeCode,
        employeeName: row.employeeName,
        revenue: 0,
        customers: new Set<string>(),
      };
      entry.revenue += row.amount;
      entry.customers.add(row.customerId);
      employeeInfo.set(row.employeeId, entry);
    }

    const scopeIds = await this.scope.getAccessibleEmployeeIds(user);
    const employees = await this.prisma.employee.findMany({
      where: {
        ...(scopeIds !== null ? { id: { in: scopeIds } } : {}),
        ...(query.employeeId ? { id: query.employeeId } : {}),
        ...(query.teamId ? { teamAssignments: { some: { teamId: query.teamId } } } : {}),
      },
      select: { id: true, code: true, fullName: true, status: true },
      orderBy: { fullName: 'asc' },
    });
    for (const employee of employees) {
      if (!employeeInfo.has(employee.id)) {
        employeeInfo.set(employee.id, {
          employeeId: employee.id,
          employeeCode: employee.code,
          employeeName: employee.fullName,
          revenue: 0,
          customers: new Set<string>(),
        });
      }
    }

    const employeeTargets = await this.prisma.kpiTarget.findMany({
      where: {
        periodId: { in: ctx.periods.map((p) => p.id) },
        employeeId: { not: null },
      },
      select: { employeeId: true, amount: true },
    });
    const targetMap = new Map<string, number>();
    for (const target of employeeTargets) {
      if (!target.employeeId) continue;
      targetMap.set(target.employeeId, (targetMap.get(target.employeeId) ?? 0) + Number(target.amount));
    }

    const byEmployee = Array.from(employeeInfo.values())
      .map((e) => {
        const kpiAmount = targetMap.get(e.employeeId) ?? 0;
        return {
          employeeId: e.employeeId,
          employeeCode: e.employeeCode,
          employeeName: e.employeeName,
          customerCount: e.customers.size,
          revenue: e.revenue,
          kpiAmount,
          kpiAssigned: targetMap.has(e.employeeId),
          completionPercent: kpiAmount > 0 ? (e.revenue / kpiAmount) * 100 : 0,
          contributionPercent: totalRevenue > 0 ? (e.revenue / totalRevenue) * 100 : 0,
        };
      })
      .sort((a, b) => b.revenue - a.revenue);

    const levels = await this.prisma.consultationLevel.findMany({
      where: {
        ...(query.levelId ? { id: query.levelId } : {}),
        ...(query.levelCode ? { code: query.levelCode } : {}),
      },
      orderBy: { sortOrder: 'asc' },
    });
    const levelMap = new Map<
      string,
      { levelId: string; code: string; name: string; color: string; customers: Set<string>; revenue: number }
    >();
    for (const level of levels) {
      levelMap.set(level.id, {
        levelId: level.id,
        code: level.code,
        name: level.name,
        color: level.color,
        customers: new Set<string>(),
        revenue: 0,
      });
    }
    for (const row of rows) {
      if (!row.levelId) continue;
      const entry = levelMap.get(row.levelId);
      if (!entry) continue;
      entry.customers.add(row.customerId);
      entry.revenue += row.amount;
    }
    const byLevel = Array.from(levelMap.values()).map((l) => ({
      levelId: l.levelId,
      code: l.code,
      name: l.name,
      color: l.color,
      customerCount: l.customers.size,
      revenue: l.revenue,
    }));

    const days = daysBetween(ctx.range.from, ctx.range.to);
    const seriesMap = new Map<string, number>();
    const bucket = (date: string) => (days <= 62 ? date : date.slice(0, 7));
    for (const row of rows) {
      const key = bucket(row.attributionDate);
      seriesMap.set(key, (seriesMap.get(key) ?? 0) + row.amount);
    }
    let series: { key: string; label: string; revenue: number }[];
    if (days <= 62) {
      series = [];
      const start = parseDateOnly(ctx.range.from);
      for (let i = 0; i < days; i++) {
        const d = new Date(start);
        d.setUTCDate(d.getUTCDate() + i);
        const key = d.toISOString().slice(0, 10);
        series.push({ key, label: `${key.slice(8, 10)}/${key.slice(5, 7)}`, revenue: seriesMap.get(key) ?? 0 });
      }
    } else {
      const [fy, fm] = ctx.range.from.split('-').map(Number);
      const [ty, tm] = ctx.range.to.split('-').map(Number);
      series = [];
      let y = fy;
      let m = fm;
      while (y < ty || (y === ty && m <= tm)) {
        const key = `${y}-${String(m).padStart(2, '0')}`;
        series.push({ key, label: `${String(m).padStart(2, '0')}/${y}`, revenue: seriesMap.get(key) ?? 0 });
        m++;
        if (m > 12) {
          m = 1;
          y++;
        }
      }
    }

    const yearPeriods = await this.prisma.kpiPeriod.findMany({
      where: { kpiYear: { year: ctx.year } },
      include: { targets: true },
      orderBy: { startDate: 'asc' },
    });
    const byPeriod = await Promise.all(
      yearPeriods.map(async (period) => {
        const pFrom = formatDateOnly(period.startDate)!;
        const pTo = formatDateOnly(period.endDate)!;
        const revenue = yearRows
          .filter((r) => r.attributionDate >= pFrom && r.attributionDate <= pTo)
          .reduce((s, r) => s + r.amount, 0);
        let kpiAmount = Number(period.targetAmount);
        let kpiAssigned = true;
        if (query.employeeId || query.teamId) {
          const targets = period.targets.filter(
            (t) =>
              (query.employeeId ? t.employeeId === query.employeeId : true) &&
              (query.teamId ? t.teamId === query.teamId : true),
          );
          kpiAmount = targets.reduce((s, t) => s + Number(t.amount), 0);
          kpiAssigned = targets.length > 0;
        }
        return {
          periodId: period.id,
          name: period.name,
          startDate: pFrom,
          endDate: pTo,
          status: period.status,
          revenue,
          kpiAmount,
          kpiAssigned,
          completionPercent: kpiAmount > 0 ? (revenue / kpiAmount) * 100 : 0,
          remaining: Math.max(kpiAmount - revenue, 0),
          exceeded: Math.max(revenue - kpiAmount, 0),
        };
      }),
    );

    const monthlyMap = new Map<string, number>();
    for (const row of yearRows) {
      const key = row.attributionDate.slice(0, 7);
      monthlyMap.set(key, (monthlyMap.get(key) ?? 0) + row.amount);
    }
    let cumulative = 0;
    const yearCumulative = monthsOfYear(ctx.year).map((month) => {
      const revenue = monthlyMap.get(month) ?? 0;
      cumulative += revenue;
      return { month, label: `${month.slice(5)}/${month.slice(0, 4)}`, revenue, cumulative };
    });

    const kpiAmount = ctx.kpi.amount;
    return {
      filters: {
        year: ctx.year,
        periodId: ctx.range.periodId ?? null,
        from: ctx.range.from,
        to: ctx.range.to,
        rangeLabel: ctx.range.label,
        employeeId: query.employeeId ?? null,
        teamId: query.teamId ?? null,
        educationType: query.educationType ?? null,
        course: query.course ?? null,
        levelId: query.levelId ?? null,
      },
      revenueDateMode: ctx.mode,
      totals: {
        revenue: totalRevenue,
        paymentCount,
        customerCount: customerMap.size,
      },
      kpi: {
        amount: kpiAmount,
        assigned: ctx.kpi.assigned,
        completionPercent: kpiAmount > 0 ? (totalRevenue / kpiAmount) * 100 : 0,
        remaining: Math.max(kpiAmount - totalRevenue, 0),
        exceeded: Math.max(totalRevenue - kpiAmount, 0),
      },
      byEmployee,
      byLevel,
      series,
      byPeriod,
      yearCumulative,
    };
  }

  async details(query: AnalyticsQueryDto & { kind?: string }, user: AuthUser) {
    const ctx = await this.resolveContext(query, user);
    const rows = await this.getRows(query, user);

    if (query.kind === 'payments') {
      return {
        range: ctx.range,
        kind: 'payments',
        data: rows.map((r) => ({
          id: r.id,
          customerCode: r.customerCode,
          customerName: r.customerName,
          employeeName: r.employeeName,
          amount: r.amount,
          paidAt: r.paidAt,
          attributionDate: r.attributionDate,
          method: r.method,
          note: r.note,
        })),
      };
    }

    const map = new Map<string, { row: RevenueRow; revenue: number; paymentCount: number }>();
    for (const row of rows) {
      const entry = map.get(row.customerId);
      if (entry) {
        entry.revenue += row.amount;
        entry.paymentCount += 1;
      } else {
        map.set(row.customerId, { row, revenue: row.amount, paymentCount: 1 });
      }
    }
    return {
      range: ctx.range,
      kind: 'customers',
      data: Array.from(map.values())
        .map(({ row, revenue, paymentCount }) => ({
          id: row.customerId,
          code: row.customerCode,
          fullName: row.customerName,
          phone: row.phone,
          employeeName: row.employeeName,
          levelCode: row.levelCode,
          levelName: row.levelName,
          levelColor: row.levelColor,
          course: row.course,
          educationType: row.educationType,
          registeredAt: row.registeredAt,
          status: row.customerStatus,
          revenue,
          paymentCount,
        }))
        .sort((a, b) => b.revenue - a.revenue),
    };
  }
}
