import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { CustomerStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.module';
import { ScopeService } from '../scope/scope.module';
import { SettingsService } from '../settings/settings-core.module';
import { PeriodLockService } from '../common/services/period-lock.service';
import { AuthUser } from '../common/types';
import { formatDateOnly, parseDateOnly, startOfDayVN, todayVN } from '../common/utils/date.util';
import {
  CreateKpiEntryDto,
  CreateCustomerDto,
  DuplicateCheckDto,
  QueryKpiEntriesDto,
  QueryMonthlyKpiTargetDto,
  QueryCustomerDto,
  SetMonthlyKpiTargetDto,
  TransferCustomerDto,
  UpdateKpiEntryDto,
  UpdateCustomerDto,
} from './dto';

const customerInclude = {
  employee: { select: { id: true, code: true, fullName: true } },
  consultationLevel: true,
  createdBy: { select: { id: true, fullName: true } },
  updatedBy: { select: { id: true, fullName: true } },
} satisfies Prisma.CustomerInclude;

@Injectable()
export class CustomersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly scope: ScopeService,
    private readonly settings: SettingsService,
    private readonly lock: PeriodLockService,
  ) {}

  private scopeWhere(user: AuthUser): Promise<{ employeeId?: { in: string[] } }> {
    return this.scope.employeeFilter(user);
  }

  async kpiEntries(user: AuthUser, query: QueryKpiEntriesDto) {
    if (query.from && query.to && query.from > query.to) {
      throw new BadRequestException('Ngày bắt đầu không được sau ngày kết thúc');
    }
    if (query.employeeId) await this.scope.assertEmployeeAccess(user, query.employeeId);

    const scopeFilter = await this.scopeWhere(user);
    const [customers, employees] = await Promise.all([
      this.prisma.customer.findMany({
        where: {
          ...scopeFilter,
          ...(query.employeeId ? { employeeId: query.employeeId } : {}),
          ...(query.from || query.to
            ? {
                registeredAt: {
                  ...(query.from ? { gte: parseDateOnly(query.from) } : {}),
                  ...(query.to ? { lte: parseDateOnly(query.to) } : {}),
                },
              }
            : {}),
        },
        include: {
          employee: { select: { id: true, fullName: true } },
          consultationLevel: { select: { code: true } },
          payments: {
            where: { status: 'VALID' },
            select: { amount: true },
          },
        },
        orderBy: [{ registeredAt: 'desc' }, { createdAt: 'desc' }],
      }),
      this.prisma.employee.findMany({
        where: query.employeeId
          ? { id: query.employeeId }
          : scopeFilter.employeeId
            ? { id: scopeFilter.employeeId }
            : {},
        select: { id: true, fullName: true },
        orderBy: { fullName: 'asc' },
      }),
    ]);

    const entries = customers.map((customer) => ({
      id: customer.id,
      date: formatDateOnly(customer.registeredAt),
      employeeId: customer.employeeId,
      employeeName: customer.employee.fullName,
      customerName: customer.fullName,
      course: customer.course ?? '',
      levelCode: customer.consultationLevel?.code ?? '',
      amount: customer.payments.reduce((sum, payment) => sum + Number(payment.amount), 0),
    }));
    const grouped = new Map<string, { employeeId: string; employeeName: string; customerCount: number; amount: number }>();
    for (const entry of entries) {
      const current = grouped.get(entry.employeeId) ?? {
        employeeId: entry.employeeId,
        employeeName: entry.employeeName,
        customerCount: 0,
        amount: 0,
      };
      current.customerCount += 1;
      current.amount += entry.amount;
      grouped.set(entry.employeeId, current);
    }
    const totalAmount = entries.reduce((sum, entry) => sum + entry.amount, 0);

    return {
      entries,
      summary: {
        customerCount: entries.length,
        amount: totalAmount,
        employees: employees.map((employee) => {
          const totals = grouped.get(employee.id);
          const amount = totals?.amount ?? 0;
          return {
            employeeId: employee.id,
            employeeName: employee.fullName,
            customerCount: totals?.customerCount ?? 0,
            amount,
            contribution: totalAmount ? (amount / totalAmount) * 100 : 0,
          };
        }),
      },
    };
  }

  async createKpiEntry(dto: CreateKpiEntryDto, user: AuthUser) {
    const employeeId = await this.resolveOwner(user, dto.employeeId);
    await this.lock.assertDateEditable(dto.date);

    const level = await this.prisma.consultationLevel.findUnique({
      where: { code: dto.levelCode },
      select: { id: true },
    });
    if (!level) {
      throw new BadRequestException(`Mức độ ${dto.levelCode} chưa được cấu hình trong hệ thống`);
    }

    const date = parseDateOnly(dto.date);
    const created = await this.prisma.$transaction(async (tx) => {
      const customer = await tx.customer.create({
        data: {
          code: await this.generateCode(),
          registeredAt: date,
          revenueDate: date,
          employeeId,
          fullName: dto.customerName.trim(),
          phone: null,
          course: dto.course.trim() || null,
          consultationLevelId: level.id,
          createdById: user.id,
          updatedById: user.id,
        },
        include: { employee: { select: { id: true, fullName: true } } },
      });

      const payment =
        dto.amount > 0
          ? await tx.payment.create({
              data: {
                customerId: customer.id,
                employeeId,
                amount: new Prisma.Decimal(dto.amount),
                paidAt: startOfDayVN(dto.date),
                revenueDate: date,
                createdById: user.id,
                updatedById: user.id,
              },
            })
          : null;

      return { customer, payment };
    });

    await this.audit.log({
      actor: user,
      entity: 'Customer',
      entityId: created.customer.id,
      action: 'CREATE',
      after: created.customer,
    });
    if (created.payment) {
      await this.audit.log({
        actor: user,
        entity: 'Payment',
        entityId: created.payment.id,
        action: 'CREATE',
        after: created.payment,
      });
    }

    return {
      id: created.customer.id,
      date: dto.date,
      employeeId,
      employeeName: created.customer.employee.fullName,
      customerName: created.customer.fullName,
      course: created.customer.course ?? '',
      levelCode: dto.levelCode,
      amount: dto.amount,
    };
  }

  async updateKpiEntry(id: string, dto: UpdateKpiEntryDto, user: AuthUser) {
    const existing = await this.prisma.customer.findUnique({
      where: { id },
      include: {
        employee: { select: { id: true, fullName: true } },
        payments: {
          where: { status: 'VALID' },
          orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
        },
      },
    });
    if (!existing) throw new NotFoundException('Không tìm thấy khách hàng');
    await this.scope.assertEmployeeAccess(user, existing.employeeId);

    const level = await this.prisma.consultationLevel.findUnique({
      where: { code: dto.levelCode },
      select: { id: true },
    });
    if (!level) {
      throw new BadRequestException(`Mức độ ${dto.levelCode} chưa được cấu hình trong hệ thống`);
    }

    const oldDate = formatDateOnly(existing.registeredAt);
    if (oldDate) await this.lock.assertDateEditable(oldDate);
    await this.lock.assertDateEditable(dto.date);
    for (const payment of existing.payments) {
      const paymentDate =
        formatDateOnly(payment.revenueDate) ??
        formatDateOnly(existing.revenueDate) ??
        formatDateOnly(payment.paidAt);
      if (paymentDate) await this.lock.assertDateEditable(paymentDate);
    }

    const date = parseDateOnly(dto.date);
    const transactionResult = await this.prisma.$transaction(async (tx) => {
      const customer = await tx.customer.update({
        where: { id },
        data: {
          registeredAt: date,
          revenueDate: date,
          fullName: dto.customerName.trim(),
          course: dto.course.trim() || null,
          consultationLevelId: level.id,
          updatedById: user.id,
        },
        include: { employee: { select: { id: true, fullName: true } } },
      });

      const paymentChanges: Array<{
        id: string;
        action: string;
        before?: unknown;
        after: unknown;
      }> = [];
      let remaining = new Prisma.Decimal(dto.amount);

      for (const payment of existing.payments) {
        if (remaining.greaterThan(0)) {
          if (remaining.greaterThanOrEqualTo(payment.amount)) {
            remaining = remaining.minus(payment.amount);
            if (formatDateOnly(payment.revenueDate) !== dto.date) {
              const updated = await tx.payment.update({
                where: { id: payment.id },
                data: { revenueDate: date, updatedById: user.id },
              });
              paymentChanges.push({
                id: payment.id,
                action: 'UPDATE',
                before: payment,
                after: updated,
              });
            }
          } else {
            const updated = await tx.payment.update({
              where: { id: payment.id },
              data: {
                amount: remaining,
                revenueDate: date,
                updatedById: user.id,
              },
            });
            paymentChanges.push({
              id: payment.id,
              action: 'UPDATE',
              before: payment,
              after: updated,
            });
            remaining = new Prisma.Decimal(0);
          }
        } else {
          const updated = await tx.payment.update({
            where: { id: payment.id },
            data: {
              status: 'VOID',
              voidedAt: new Date(),
              updatedById: user.id,
            },
          });
          paymentChanges.push({
            id: payment.id,
            action: 'VOID',
            before: payment,
            after: updated,
          });
        }
      }

      if (remaining.greaterThan(0)) {
        const created = await tx.payment.create({
          data: {
            customerId: id,
            employeeId: existing.employeeId,
            amount: remaining,
            paidAt: startOfDayVN(dto.date),
            revenueDate: date,
            createdById: user.id,
            updatedById: user.id,
          },
        });
        paymentChanges.push({ id: created.id, action: 'CREATE', after: created });
      }

      return { customer, paymentChanges };
    });

    await this.audit.log({
      actor: user,
      entity: 'Customer',
      entityId: id,
      action: 'UPDATE',
      before: existing,
      after: transactionResult.customer,
    });
    await Promise.all(
      transactionResult.paymentChanges.map((change) =>
        this.audit.log({
          actor: user,
          entity: 'Payment',
          entityId: change.id,
          action: change.action,
          before: change.before,
          after: change.after,
        }),
      ),
    );

    return {
      id: transactionResult.customer.id,
      date: dto.date,
      employeeId: existing.employeeId,
      employeeName: existing.employee.fullName,
      customerName: transactionResult.customer.fullName,
      course: transactionResult.customer.course ?? '',
      levelCode: dto.levelCode,
      amount: dto.amount,
    };
  }

  async monthlyKpiTarget(query: QueryMonthlyKpiTargetDto) {
    const target = await this.prisma.monthlyKpiTarget.findUnique({
      where: { month: query.month },
      select: { amount: true },
    });
    return {
      month: query.month,
      amount: Number(target?.amount ?? 0),
      configured: Boolean(target),
    };
  }

  async setMonthlyKpiTarget(dto: SetMonthlyKpiTargetDto, user: AuthUser) {
    if (user.role !== 'ADMIN' && !(user.role === 'MANAGER' && user.canConfigureKpi)) {
      throw new ForbiddenException('Bạn không có quyền cập nhật KPI tháng');
    }

    const existing = await this.prisma.monthlyKpiTarget.findUnique({
      where: { month: dto.month },
    });
    const target = await this.prisma.monthlyKpiTarget.upsert({
      where: { month: dto.month },
      create: {
        month: dto.month,
        amount: new Prisma.Decimal(dto.amount),
        updatedById: user.id,
      },
      update: {
        amount: new Prisma.Decimal(dto.amount),
        updatedById: user.id,
      },
    });

    await this.audit.log({
      actor: user,
      entity: 'MonthlyKpiTarget',
      entityId: target.id,
      action: existing ? 'UPDATE' : 'CREATE',
      before: existing,
      after: target,
    });
    return { month: target.month, amount: Number(target.amount), configured: true };
  }

  async list(user: AuthUser, query: QueryCustomerDto) {
    const page = query.page ?? 1;
    const pageSize = Math.min(query.pageSize ?? 20, 200);
    const scopeFilter = await this.scopeWhere(user);

    const where: Prisma.CustomerWhereInput = {
      ...scopeFilter,
      ...(query.employeeId ? { employeeId: query.employeeId } : {}),
      ...(query.source
        ? query.source === '__unknown'
          ? { source: null }
          : { source: { equals: query.source, mode: 'insensitive' } }
        : {}),
      ...(query.teamId
        ? { employee: { teamAssignments: { some: { teamId: query.teamId } } } }
        : {}),
      ...(query.course ? { course: { equals: query.course, mode: 'insensitive' } } : {}),
      ...(query.educationType ? { educationType: query.educationType } : {}),
      ...(query.levelId ? { consultationLevelId: query.levelId } : {}),
      ...(query.levelCode ? { consultationLevel: { code: query.levelCode } } : {}),
      ...(query.status ? { status: query.status } : {}),
      ...(query.from || query.to
        ? {
            registeredAt: {
              ...(query.from ? { gte: parseDateOnly(query.from) } : {}),
              ...(query.to ? { lte: parseDateOnly(query.to) } : {}),
            },
          }
        : {}),
      ...(query.search
        ? {
            OR: [
              { code: { contains: query.search, mode: 'insensitive' } },
              { fullName: { contains: query.search, mode: 'insensitive' } },
              { phone: { contains: query.search } },
              { identityNumber: { contains: query.search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const orderBy: Prisma.CustomerOrderByWithRelationInput = {
      [query.sortBy ?? 'registeredAt']: query.sortOrder ?? 'desc',
    };

    const [total, customers] = await this.prisma.$transaction([
      this.prisma.customer.count({ where }),
      this.prisma.customer.findMany({
        where,
        include: customerInclude,
        orderBy,
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);

    const ids = customers.map((c) => c.id);
    const sums = ids.length
      ? await this.prisma.payment.groupBy({
          by: ['customerId'],
          where: { customerId: { in: ids }, status: 'VALID' },
          _sum: { amount: true },
          _count: { _all: true },
        })
      : [];

    const sumMap = new Map(
      sums.map((s) => [s.customerId, { total: Number(s._sum.amount ?? 0), count: s._count._all }]),
    );

    return {
      data: customers.map((c) => ({
        ...c,
        totalCollected: sumMap.get(c.id)?.total ?? 0,
        paymentCount: sumMap.get(c.id)?.count ?? 0,
      })),
      meta: { page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)) },
    };
  }

  async sourceSummary(user: AuthUser, query: QueryCustomerDto) {
    const scopeFilter = await this.scopeWhere(user);
    const where: Prisma.CustomerWhereInput = {
      ...scopeFilter,
      ...(query.employeeId ? { employeeId: query.employeeId } : {}),
      ...(query.teamId
        ? { employee: { teamAssignments: { some: { teamId: query.teamId } } } }
        : {}),
      ...(query.course ? { course: { equals: query.course, mode: 'insensitive' } } : {}),
      ...(query.educationType ? { educationType: query.educationType } : {}),
      ...(query.levelId ? { consultationLevelId: query.levelId } : {}),
      ...(query.status ? { status: query.status } : {}),
      ...(query.from || query.to
        ? {
            registeredAt: {
              ...(query.from ? { gte: parseDateOnly(query.from) } : {}),
              ...(query.to ? { lte: parseDateOnly(query.to) } : {}),
            },
          }
        : {}),
    };

    const customers = await this.prisma.customer.findMany({
      where,
      include: customerInclude,
      orderBy: [{ registeredAt: 'desc' }, { fullName: 'asc' }],
      take: 1000,
    });

    const customerIds = customers.map((customer) => customer.id);
    const payments = customerIds.length
      ? await this.prisma.payment.findMany({
          where: { customerId: { in: customerIds }, status: 'VALID' },
          select: { customerId: true, amount: true },
        })
      : [];
    const revenueByCustomer = new Map<string, number>();
    for (const payment of payments) {
      revenueByCustomer.set(
        payment.customerId,
        (revenueByCustomer.get(payment.customerId) ?? 0) + Number(payment.amount),
      );
    }

    const grouped = new Map<string, typeof customers>();
    for (const customer of customers) {
      const source = customer.source?.trim() || 'Chưa xác định';
      const group = grouped.get(source) ?? [];
      group.push(customer);
      grouped.set(source, group);
    }

    const sources = Array.from(grouped.entries())
      .map(([source, rows]) => ({
        source,
        customerCount: rows.length,
        convertedCount: rows.filter((row) => row.status === 'CONVERTED').length,
        revenue: rows.reduce((sum, row) => sum + (revenueByCustomer.get(row.id) ?? 0), 0),
      }))
      .sort((a, b) => b.revenue - a.revenue || b.customerCount - a.customerCount);

    const selectedSource = query.source;
    const selectedRows =
      !selectedSource
        ? customers
        : selectedSource === '__unknown'
          ? customers.filter((customer) => !customer.source?.trim())
          : customers.filter((customer) => customer.source?.trim().toLowerCase() === selectedSource.toLowerCase());

    return {
      sources,
      totals: {
        customerCount: customers.length,
        sourceCount: sources.length,
        revenue: customers.reduce((sum, row) => sum + (revenueByCustomer.get(row.id) ?? 0), 0),
      },
      customers: selectedRows.map((customer) => ({
        ...customer,
        totalCollected: revenueByCustomer.get(customer.id) ?? 0,
      })),
    };
  }

  async findOne(user: AuthUser, id: string) {
    const customer = await this.prisma.customer.findUnique({
      where: { id },
      include: {
        ...customerInclude,
        payments: {
          include: { createdBy: { select: { id: true, fullName: true } } },
          orderBy: { paidAt: 'desc' },
        },
        assignments: {
          include: {
            fromEmployee: { select: { id: true, fullName: true } },
            toEmployee: { select: { id: true, fullName: true } },
          },
          orderBy: { createdAt: 'desc' },
        },
      },
    });
    if (!customer) throw new NotFoundException('Không tìm thấy khách hàng');
    await this.scope.assertEmployeeAccess(user, customer.employeeId);

    const totalCollected = customer.payments
      .filter((p) => p.status === 'VALID')
      .reduce((sum, p) => sum + Number(p.amount), 0);

    return { ...customer, totalCollected };
  }

  async checkDuplicate(query: DuplicateCheckDto) {
    const phone = query.phone?.trim();
    const identityNumber = query.identityNumber?.trim();
    if (!phone && !identityNumber) return { isDuplicate: false, matches: [] };

    const matches = await this.prisma.customer.findMany({
      where: {
        ...(query.excludeId ? { id: { not: query.excludeId } } : {}),
        OR: [
          ...(phone ? [{ phone: { contains: phone } }] : []),
          ...(identityNumber
            ? [{ identityNumber: { contains: identityNumber, mode: 'insensitive' as const } }]
            : []),
        ],
      },
      select: {
        id: true,
        code: true,
        fullName: true,
        phone: true,
        identityNumber: true,
        employee: { select: { fullName: true } },
        status: true,
      },
      take: 10,
    });

    return { isDuplicate: matches.length > 0, matches };
  }

  private async generateCode(): Promise<string> {
    const base = `KH${todayVN().replace(/-/g, '')}`;
    const todayCount = await this.prisma.customer.count({
      where: { registeredAt: parseDateOnly(todayVN()) },
    });
    let n = todayCount + 1;
    for (let i = 0; i < 100; i++) {
      const code = `${base}${String(n).padStart(3, '0')}`;
      const exists = await this.prisma.customer.findUnique({ where: { code } });
      if (!exists) return code;
      n++;
    }
    return `${base}${Date.now().toString().slice(-4)}`;
  }

  private async resolveOwner(user: AuthUser, employeeId?: string): Promise<string> {
    const target = employeeId || user.employeeId;
    if (!target) {
      throw new BadRequestException('Tài khoản chưa gắn với nhân viên, không thể gán khách hàng');
    }
    await this.scope.assertEmployeeAccess(user, target);
    if (user.role === 'STAFF' && target !== user.employeeId) {
      throw new ForbiddenException('Bạn chỉ được tạo khách hàng cho chính mình');
    }
    const employee = await this.prisma.employee.findUnique({
      where: { id: target },
      select: { id: true, status: true },
    });
    if (!employee) throw new BadRequestException('Nhân viên phụ trách không tồn tại');
    return target;
  }

  private async assertLevelExists(levelId?: string | null) {
    if (!levelId) return;
    const level = await this.prisma.consultationLevel.findUnique({ where: { id: levelId } });
    if (!level) throw new BadRequestException('Mức độ tư vấn không tồn tại');
  }

  async create(dto: CreateCustomerDto, user: AuthUser) {
    const employeeId = await this.resolveOwner(user, dto.employeeId);
    await this.assertLevelExists(dto.consultationLevelId);

    if (this.settings && (await this.settings.getDuplicateCheckMode()) === 'block') {
      const dup = await this.checkDuplicate({ phone: dto.phone, identityNumber: dto.identityNumber });
      if (dup.isDuplicate) {
        throw new ConflictException(
          `Phát hiện khách hàng trùng (${dup.matches[0]?.code} - ${dup.matches[0]?.fullName}). Hệ thống đang cấu hình chặn trùng.`,
        );
      }
    }

    if (dto.revenueDate) await this.lock.assertDateEditable(dto.revenueDate);

    const customer = await this.prisma.customer.create({
      data: {
        code: await this.generateCode(),
        registeredAt: dto.registeredAt ? parseDateOnly(dto.registeredAt) : parseDateOnly(todayVN()),
        employeeId,
        fullName: dto.fullName.trim(),
        phone: dto.phone.trim(),
        identityNumber: dto.identityNumber?.trim() || null,
        source: dto.source?.trim() || null,
        course: dto.course?.trim() || null,
        educationType: dto.educationType?.trim() || null,
        consultationLevelId: dto.consultationLevelId || null,
        revenueDate: dto.revenueDate ? parseDateOnly(dto.revenueDate) : null,
        status: dto.status ?? 'ACTIVE',
        notes: dto.notes?.trim() || null,
        createdById: user.id,
        updatedById: user.id,
      },
      include: customerInclude,
    });

    await this.audit.log({ actor: user, entity: 'Customer', entityId: customer.id, action: 'CREATE', after: customer });
    return customer;
  }

  async update(id: string, dto: UpdateCustomerDto, user: AuthUser) {
    const existing = await this.prisma.customer.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Không tìm thấy khách hàng');
    await this.scope.assertEmployeeAccess(user, existing.employeeId);

    if (dto.employeeId && dto.employeeId !== existing.employeeId) {
      if (user.role === 'STAFF') {
        throw new ForbiddenException('Chỉ quản lý mới được chuyển nhân viên phụ trách');
      }
      await this.resolveOwner(user, dto.employeeId);
      const target = await this.prisma.employee.findUnique({ where: { id: dto.employeeId } });
      if (!target) throw new BadRequestException('Nhân viên phụ trách không tồn tại');
    }
    await this.assertLevelExists(dto.consultationLevelId);

    if (dto.revenueDate !== undefined && dto.revenueDate !== formatDateOnly(existing.revenueDate)) {
      if (dto.revenueDate) await this.lock.assertDateEditable(dto.revenueDate);
      if (existing.revenueDate) await this.lock.assertDateEditable(formatDateOnly(existing.revenueDate)!);
    }

    const newEmployeeId = dto.employeeId && dto.employeeId !== existing.employeeId ? dto.employeeId : null;

    const customer = await this.prisma.$transaction(async (tx) => {
      if (newEmployeeId) {
        await tx.customerAssignment.create({
          data: {
            customerId: id,
            fromEmployeeId: existing.employeeId,
            toEmployeeId: newEmployeeId,
            changedById: user.id,
            note: 'Chuyển nhân viên phụ trách',
          },
        });
      }

      return tx.customer.update({
        where: { id },
        data: {
          ...(dto.registeredAt !== undefined ? { registeredAt: parseDateOnly(dto.registeredAt) } : {}),
          ...(newEmployeeId ? { employeeId: newEmployeeId } : {}),
          ...(dto.fullName !== undefined ? { fullName: dto.fullName.trim() } : {}),
          ...(dto.phone !== undefined ? { phone: dto.phone.trim() } : {}),
          ...(dto.identityNumber !== undefined
            ? { identityNumber: dto.identityNumber?.trim() || null }
            : {}),
          ...(dto.source !== undefined ? { source: dto.source?.trim() || null } : {}),
          ...(dto.course !== undefined ? { course: dto.course?.trim() || null } : {}),
          ...(dto.educationType !== undefined ? { educationType: dto.educationType?.trim() || null } : {}),
          ...(dto.consultationLevelId !== undefined
            ? { consultationLevelId: dto.consultationLevelId || null }
            : {}),
          ...(dto.revenueDate !== undefined
            ? { revenueDate: dto.revenueDate ? parseDateOnly(dto.revenueDate) : null }
            : {}),
          ...(dto.status !== undefined ? { status: dto.status } : {}),
          ...(dto.notes !== undefined ? { notes: dto.notes?.trim() || null } : {}),
          updatedById: user.id,
        },
        include: customerInclude,
      });
    });

    await this.audit.log({
      actor: user,
      entity: 'Customer',
      entityId: id,
      action: newEmployeeId ? 'TRANSFER' : 'UPDATE',
      before: { ...existing, revenueDate: formatDateOnly(existing.revenueDate) },
      after: customer,
    });
    return customer;
  }

  async transfer(id: string, dto: TransferCustomerDto, user: AuthUser) {
    if (user.role === 'STAFF') throw new ForbiddenException('Chỉ quản lý mới được chuyển khách hàng');
    const existing = await this.prisma.customer.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Không tìm thấy khách hàng');
    await this.scope.assertEmployeeAccess(user, existing.employeeId);
    if (dto.toEmployeeId === existing.employeeId) {
      throw new BadRequestException('Khách hàng đang do nhân viên này phụ trách');
    }
    await this.resolveOwner(user, dto.toEmployeeId);

    const customer = await this.prisma.$transaction(async (tx) => {
      await tx.customerAssignment.create({
        data: {
          customerId: id,
          fromEmployeeId: existing.employeeId,
          toEmployeeId: dto.toEmployeeId,
          changedById: user.id,
          note: dto.note?.trim() || null,
        },
      });
      return tx.customer.update({
        where: { id },
        data: { employeeId: dto.toEmployeeId, updatedById: user.id },
        include: customerInclude,
      });
    });

    await this.audit.log({
      actor: user,
      entity: 'Customer',
      entityId: id,
      action: 'TRANSFER',
      before: { employeeId: existing.employeeId },
      after: { employeeId: dto.toEmployeeId, note: dto.note },
    });
    return customer;
  }

  async remove(id: string, user: AuthUser) {
    const existing = await this.prisma.customer.findUnique({
      where: { id },
      include: { _count: { select: { payments: true } } },
    });
    if (!existing) throw new NotFoundException('Không tìm thấy khách hàng');
    if (existing._count.payments > 0) {
      throw new BadRequestException(
        'Khách hàng đã có khoản thu, không thể xóa. Hãy chuyển trạng thái sang "Không tiếp tục".',
      );
    }
    await this.prisma.customer.delete({ where: { id } });
    await this.audit.log({
      actor: user,
      entity: 'Customer',
      entityId: id,
      action: 'DELETE',
      before: { ...existing, registeredAt: formatDateOnly(existing.registeredAt) },
    });
    return { message: 'Đã xóa khách hàng' };
  }
}
