import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.module';
import { ScopeService } from '../scope/scope.module';
import { AuthUser } from '../common/types';
import { formatDateOnly, parseDateOnly } from '../common/utils/date.util';
import {
  CreateKpiPeriodDto,
  CreateKpiYearDto,
  QueryKpiPeriodDto,
  SetKpiTargetsDto,
  UpdateKpiPeriodDto,
  UpdateKpiYearDto,
} from './dto';

const periodInclude = {
  kpiYear: { select: { id: true, name: true, year: true, totalTarget: true } },
  targets: {
    include: {
      employee: { select: { id: true, code: true, fullName: true, status: true } },
      team: { select: { id: true, code: true, name: true } },
    },
    orderBy: { createdAt: 'asc' },
  },
} satisfies Prisma.KpiPeriodInclude;

@Injectable()
export class KpiService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly scope: ScopeService,
  ) {}

  private assertConfig(user: AuthUser) {
    this.scope.assertKpiConfigAllowed(user);
  }

  private validateDates(start: string, end: string, year?: number) {
    if (start > end) throw new BadRequestException('Ngày bắt đầu phải trước hoặc bằng ngày kết thúc');
    if (year) {
      if (start < `${year}-01-01` || end > `${year}-12-31`) {
        throw new BadRequestException(`Kỳ KPI phải nằm trong năm ${year}`);
      }
    }
  }

  async listYears(user: AuthUser) {
    const accessible = await this.scope.getAccessibleEmployeeIds(user);
    const years = await this.prisma.kpiYear.findMany({
      include: {
        periods: {
          include: {
            targets:
              accessible === null
                ? true
                : { where: { employeeId: { in: accessible } } },
            _count: { select: { targets: true } },
          },
          orderBy: { startDate: 'asc' },
        },
      },
      orderBy: { year: 'desc' },
    });
    void user;
    return years;
  }

  async createYear(dto: CreateKpiYearDto, user: AuthUser) {
    this.assertConfig(user);
    const exists = await this.prisma.kpiYear.findUnique({ where: { year: dto.year } });
    if (exists) throw new BadRequestException(`KPI năm ${dto.year} đã tồn tại`);

    const year = await this.prisma.kpiYear.create({
      data: {
        name: dto.name.trim(),
        year: dto.year,
        totalTarget: dto.totalTarget,
        note: dto.note?.trim() || null,
        createdById: user.id,
      },
    });
    await this.audit.log({ actor: user, entity: 'KpiYear', entityId: year.id, action: 'CREATE', after: year });
    return year;
  }

  async updateYear(id: string, dto: UpdateKpiYearDto, user: AuthUser) {
    this.assertConfig(user);
    const existing = await this.prisma.kpiYear.findUnique({
      where: { id },
      include: { periods: { select: { status: true } } },
    });
    if (!existing) throw new NotFoundException('Không tìm thấy KPI năm');

    if (
      dto.totalTarget !== undefined &&
      Number(dto.totalTarget) !== Number(existing.totalTarget) &&
      existing.periods.some((p) => p.status === 'CLOSED')
    ) {
      throw new BadRequestException(
        'KPI năm đang có kỳ đã khóa, không thể thay đổi tổng chỉ tiêu. Hãy mở khóa kỳ trước.',
      );
    }

    const year = await this.prisma.kpiYear.update({
      where: { id },
      data: {
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(dto.totalTarget !== undefined ? { totalTarget: dto.totalTarget } : {}),
        ...(dto.note !== undefined ? { note: dto.note?.trim() || null } : {}),
      },
    });
    await this.audit.log({
      actor: user,
      entity: 'KpiYear',
      entityId: id,
      action: 'UPDATE',
      before: existing,
      after: year,
    });
    return year;
  }

  async deleteYear(id: string, user: AuthUser) {
    this.assertConfig(user);
    const existing = await this.prisma.kpiYear.findUnique({
      where: { id },
      include: { _count: { select: { periods: true } } },
    });
    if (!existing) throw new NotFoundException('Không tìm thấy KPI năm');
    if (existing._count.periods > 0) {
      throw new BadRequestException('KPI năm đã có kỳ, hãy xóa các kỳ trước khi xóa năm');
    }
    await this.prisma.kpiYear.delete({ where: { id } });
    await this.audit.log({ actor: user, entity: 'KpiYear', entityId: id, action: 'DELETE', before: existing });
    return { message: 'Đã xóa KPI năm' };
  }

  async listPeriods(user: AuthUser, query: QueryKpiPeriodDto) {
    const accessible = await this.scope.getAccessibleEmployeeIds(user);
    const periods = await this.prisma.kpiPeriod.findMany({
      where: {
        ...(query.yearId ? { kpiYearId: query.yearId } : {}),
        ...(query.year ? { kpiYear: { year: query.year } } : {}),
      },
      include: {
        ...periodInclude,
        ...(accessible !== null
          ? { targets: { where: { employeeId: { in: accessible } } } }
          : {}),
      },
      orderBy: { startDate: 'asc' },
    });

    if (user.role === 'STAFF') {
      return periods.map((p) => ({
        ...p,
        targets: p.targets.filter((t) => t.employeeId === user.employeeId),
      }));
    }
    return periods;
  }

  async getPeriod(user: AuthUser, id: string) {
    const period = await this.prisma.kpiPeriod.findUnique({
      where: { id },
      include: periodInclude,
    });
    if (!period) throw new NotFoundException('Không tìm thấy kỳ KPI');
    if (user.role === 'STAFF') {
      const accessible = await this.scope.getAccessibleEmployeeIds(user);
      return {
        ...period,
        targets: period.targets.filter(
          (t) => accessible === null || (t.employeeId && accessible.includes(t.employeeId)),
        ),
      };
    }
    return period;
  }

  async createPeriod(dto: CreateKpiPeriodDto, user: AuthUser) {
    this.assertConfig(user);
    const year = await this.prisma.kpiYear.findUnique({ where: { id: dto.kpiYearId } });
    if (!year) throw new NotFoundException('KPI năm không tồn tại');
    this.validateDates(dto.startDate, dto.endDate, year.year);

    await this.assertNoOverlap(
      dto.kpiYearId,
      dto.startDate,
      dto.endDate,
      undefined,
      dto.name,
    );

    const period = await this.prisma.kpiPeriod.create({
      data: {
        kpiYearId: dto.kpiYearId,
        name: dto.name.trim(),
        startDate: parseDateOnly(dto.startDate),
        endDate: parseDateOnly(dto.endDate),
        targetAmount: dto.targetAmount,
        note: dto.note?.trim() || null,
        createdById: user.id,
      },
      include: periodInclude,
    });
    await this.audit.log({
      actor: user,
      entity: 'KpiPeriod',
      entityId: period.id,
      action: 'CREATE',
      after: { ...period, startDate: dto.startDate, endDate: dto.endDate },
    });
    return period;
  }

  private async assertNoOverlap(
    kpiYearId: string,
    start: string,
    end: string,
    excludeId: string | undefined,
    name: string,
  ) {
    const overlap = await this.prisma.kpiPeriod.findFirst({
      where: {
        kpiYearId,
        ...(excludeId ? { id: { not: excludeId } } : {}),
        startDate: { lte: parseDateOnly(end) },
        endDate: { gte: parseDateOnly(start) },
      },
      select: { id: true, name: true, startDate: true, endDate: true },
    });
    if (overlap) {
      throw new BadRequestException(
        `Kỳ "${name}" bị trùng thời gian với kỳ "${overlap.name}" (${formatDateOnly(
          overlap.startDate,
        )} → ${formatDateOnly(overlap.endDate)}). Các kỳ KPI không được chồng lấn.`,
      );
    }
  }

  async updatePeriod(id: string, dto: UpdateKpiPeriodDto, user: AuthUser) {
    this.assertConfig(user);
    const existing = await this.prisma.kpiPeriod.findUnique({
      where: { id },
      include: { kpiYear: true },
    });
    if (!existing) throw new NotFoundException('Không tìm thấy kỳ KPI');
    if (existing.status === 'CLOSED') {
      throw new BadRequestException('Kỳ KPI đã khóa. Chỉ quản trị viên được mở khóa để chỉnh sửa.');
    }

    const start = dto.startDate ?? formatDateOnly(existing.startDate)!;
    const end = dto.endDate ?? formatDateOnly(existing.endDate)!;
    this.validateDates(start, end, existing.kpiYear.year);
    await this.assertNoOverlap(existing.kpiYearId, start, end, id, dto.name ?? existing.name);

    const period = await this.prisma.kpiPeriod.update({
      where: { id },
      data: {
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(dto.startDate !== undefined ? { startDate: parseDateOnly(dto.startDate) } : {}),
        ...(dto.endDate !== undefined ? { endDate: parseDateOnly(dto.endDate) } : {}),
        ...(dto.targetAmount !== undefined ? { targetAmount: dto.targetAmount } : {}),
        ...(dto.note !== undefined ? { note: dto.note?.trim() || null } : {}),
      },
      include: periodInclude,
    });

    await this.audit.log({
      actor: user,
      entity: 'KpiPeriod',
      entityId: id,
      action: 'UPDATE',
      before: {
        ...existing,
        startDate: formatDateOnly(existing.startDate),
        endDate: formatDateOnly(existing.endDate),
      },
      after: { ...period, startDate: formatDateOnly(period.startDate), endDate: formatDateOnly(period.endDate) },
    });
    return period;
  }

  async closePeriod(id: string, user: AuthUser) {
    this.assertConfig(user);
    const existing = await this.prisma.kpiPeriod.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Không tìm thấy kỳ KPI');
    if (existing.status === 'CLOSED') throw new BadRequestException('Kỳ KPI đã được đóng');

    const period = await this.prisma.kpiPeriod.update({
      where: { id },
      data: { status: 'CLOSED', lockedAt: new Date(), lockedById: user.id },
      include: periodInclude,
    });
    await this.audit.log({
      actor: user,
      entity: 'KpiPeriod',
      entityId: id,
      action: 'CLOSE',
      before: { status: existing.status },
      after: { status: 'CLOSED' },
    });
    return period;
  }

  async unlockPeriod(id: string, user: AuthUser) {
    if (user.role !== 'ADMIN') {
      throw new ForbiddenException('Chỉ quản trị viên được mở khóa kỳ KPI');
    }
    const existing = await this.prisma.kpiPeriod.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Không tìm thấy kỳ KPI');
    if (existing.status === 'OPEN') throw new BadRequestException('Kỳ KPI đang mở');

    const period = await this.prisma.kpiPeriod.update({
      where: { id },
      data: { status: 'OPEN', lockedAt: null, lockedById: null },
      include: periodInclude,
    });
    await this.audit.log({
      actor: user,
      entity: 'KpiPeriod',
      entityId: id,
      action: 'UNLOCK',
      before: { status: existing.status },
      after: { status: 'OPEN' },
    });
    return period;
  }

  async deletePeriod(id: string, user: AuthUser) {
    this.assertConfig(user);
    const existing = await this.prisma.kpiPeriod.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Không tìm thấy kỳ KPI');
    if (existing.status === 'CLOSED') {
      throw new BadRequestException('Kỳ KPI đã khóa, chỉ quản trị viên được mở khóa trước khi xóa');
    }
    await this.prisma.kpiPeriod.delete({ where: { id } });
    await this.audit.log({
      actor: user,
      entity: 'KpiPeriod',
      entityId: id,
      action: 'DELETE',
      before: {
        ...existing,
        startDate: formatDateOnly(existing.startDate),
        endDate: formatDateOnly(existing.endDate),
      },
    });
    return { message: 'Đã xóa kỳ KPI' };
  }

  async getTargets(user: AuthUser, periodId: string) {
    const period = await this.prisma.kpiPeriod.findUnique({
      where: { id: periodId },
      include: periodInclude,
    });
    if (!period) throw new NotFoundException('Không tìm thấy kỳ KPI');

    const accessible = await this.scope.getAccessibleEmployeeIds(user);
    const targets =
      accessible === null
        ? period.targets
        : period.targets.filter((t) => !t.employeeId || accessible.includes(t.employeeId));

    return { ...period, targets };
  }

  async setTargets(periodId: string, dto: SetKpiTargetsDto, user: AuthUser) {
    this.assertConfig(user);
    const period = await this.prisma.kpiPeriod.findUnique({
      where: { id: periodId },
      include: periodInclude,
    });
    if (!period) throw new NotFoundException('Không tìm thấy kỳ KPI');
    if (period.status === 'CLOSED') {
      throw new BadRequestException('Kỳ KPI đã khóa, không thể phân bổ chỉ tiêu');
    }

    const seen = new Set<string>();
    const employeeIds = new Set<string>();
    const teamIds = new Set<string>();
    for (const target of dto.targets) {
      if (!!target.employeeId === !!target.teamId) {
        throw new BadRequestException('Mỗi dòng chỉ tiêu phải chọn đúng một: nhân viên hoặc nhóm');
      }
      const key = target.employeeId ? `e:${target.employeeId}` : `t:${target.teamId}`;
      if (seen.has(key)) throw new BadRequestException('Chỉ tiêu bị lặp cho cùng nhân viên/nhóm');
      seen.add(key);
      if (target.employeeId) employeeIds.add(target.employeeId);
      if (target.teamId) teamIds.add(target.teamId);
    }

    if (employeeIds.size) {
      const count = await this.prisma.employee.count({ where: { id: { in: [...employeeIds] } } });
      if (count !== employeeIds.size) throw new BadRequestException('Có nhân viên không tồn tại');
    }
    if (teamIds.size) {
      const count = await this.prisma.team.count({ where: { id: { in: [...teamIds] } } });
      if (count !== teamIds.size) throw new BadRequestException('Có nhóm không tồn tại');
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.kpiTarget.deleteMany({ where: { periodId } });
      if (dto.targets.length) {
        await tx.kpiTarget.createMany({
          data: dto.targets.map((t) => ({
            periodId,
            employeeId: t.employeeId || null,
            teamId: t.teamId || null,
            amount: t.amount,
          })),
        });
      }
      return tx.kpiPeriod.findUniqueOrThrow({ where: { id: periodId }, include: periodInclude });
    });

    await this.audit.log({
      actor: user,
      entity: 'KpiPeriod',
      entityId: periodId,
      action: 'SET_TARGETS',
      before: period.targets.map((t) => ({
        employeeId: t.employeeId,
        teamId: t.teamId,
        amount: Number(t.amount),
      })),
      after: dto.targets,
    });
    return updated;
  }

  async history(periodId: string) {
    const period = await this.prisma.kpiPeriod.findUnique({ where: { id: periodId } });
    if (!period) throw new NotFoundException('Không tìm thấy kỳ KPI');
    return this.prisma.auditLog.findMany({
      where: { entity: 'KpiPeriod', entityId: periodId },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }
}
