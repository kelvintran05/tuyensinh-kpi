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
import { SettingsService } from '../settings/settings-core.module';
import { PeriodLockService } from '../common/services/period-lock.service';
import { AuthUser } from '../common/types';
import {
  formatDateOnly,
  localDateString,
  parseDateOnly,
  startOfDayVN,
  endExclusiveVN,
} from '../common/utils/date.util';
import { CreatePaymentDto, QueryPaymentDto, UpdatePaymentDto } from './dto';

const paymentInclude = {
  customer: {
    select: {
      id: true,
      code: true,
      fullName: true,
      phone: true,
      employeeId: true,
      revenueDate: true,
      consultationLevel: { select: { id: true, code: true, name: true, color: true } },
    },
  },
  employee: { select: { id: true, code: true, fullName: true } },
  createdBy: { select: { id: true, fullName: true } },
  updatedBy: { select: { id: true, fullName: true } },
} satisfies Prisma.PaymentInclude;

@Injectable()
export class PaymentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly scope: ScopeService,
    private readonly settings: SettingsService,
    private readonly lock: PeriodLockService,
  ) {}

  private async attributionDate(payment: {
    paidAt: Date;
    revenueDate: Date | null;
    customer: { revenueDate: Date | null };
  }): Promise<string> {
    const mode = await this.settings.getRevenueDateMode();
    if (mode === 'CUSTOMER_DATE') {
      return (
        formatDateOnly(payment.customer.revenueDate) ??
        formatDateOnly(payment.revenueDate) ??
        localDateString(payment.paidAt)
      );
    }
    return formatDateOnly(payment.revenueDate) ?? localDateString(payment.paidAt);
  }

  async list(user: AuthUser, query: QueryPaymentDto) {
    const page = query.page ?? 1;
    const pageSize = Math.min(query.pageSize ?? 20, 200);
    const scopeFilter = await this.scope.employeeFilter(user);

    const where: Prisma.PaymentWhereInput = {
      ...(scopeFilter.employeeId
        ? { customer: { employeeId: scopeFilter.employeeId } }
        : {}),
      ...(query.customerId ? { customerId: query.customerId } : {}),
      ...(query.employeeId ? { employeeId: query.employeeId } : {}),
      ...(query.teamId
        ? { employee: { teamAssignments: { some: { teamId: query.teamId } } } }
        : {}),
      ...(query.status ? { status: query.status } : {}),
      ...(query.from || query.to
        ? {
            paidAt: {
              ...(query.from ? { gte: startOfDayVN(query.from) } : {}),
              ...(query.to ? { lt: endExclusiveVN(query.to) } : {}),
            },
          }
        : {}),
      ...(query.search
        ? {
            OR: [
              { customer: { fullName: { contains: query.search, mode: 'insensitive' } } },
              { customer: { code: { contains: query.search, mode: 'insensitive' } } },
              { note: { contains: query.search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [total, data, sum] = await this.prisma.$transaction([
      this.prisma.payment.count({ where }),
      this.prisma.payment.findMany({
        where,
        include: paymentInclude,
        orderBy: [{ paidAt: 'desc' }, { createdAt: 'desc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.payment.aggregate({
        where: { ...where, status: 'VALID' },
        _sum: { amount: true },
      }),
    ]);

    return {
      data,
      totalAmount: Number(sum._sum.amount ?? 0),
      meta: { page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)) },
    };
  }

  async findOne(user: AuthUser, id: string) {
    const payment = await this.prisma.payment.findUnique({
      where: { id },
      include: paymentInclude,
    });
    if (!payment) throw new NotFoundException('Không tìm thấy khoản thu');
    await this.scope.assertEmployeeAccess(user, payment.customer.employeeId);
    return payment;
  }

  private async resolveEmployeeId(
    user: AuthUser,
    customerEmployeeId: string,
    requested?: string,
  ): Promise<string> {
    if (!requested || requested === customerEmployeeId) return customerEmployeeId;
    if (user.role === 'STAFF') {
      throw new ForbiddenException('Bạn không được ghi nhận khoản thu cho nhân viên khác');
    }
    await this.scope.assertEmployeeAccess(user, requested);
    return requested;
  }

  async create(dto: CreatePaymentDto, user: AuthUser) {
    const customer = await this.prisma.customer.findUnique({
      where: { id: dto.customerId },
      select: { id: true, employeeId: true, revenueDate: true, fullName: true, code: true },
    });
    if (!customer) throw new NotFoundException('Không tìm thấy khách hàng');
    await this.scope.assertEmployeeAccess(user, customer.employeeId);

    const employeeId = await this.resolveEmployeeId(user, customer.employeeId, dto.employeeId);
    const paidAt = startOfDayVN(dto.paidAt);

    const attribution =
      (await this.settings.getRevenueDateMode()) === 'CUSTOMER_DATE'
        ? formatDateOnly(customer.revenueDate) ?? dto.revenueDate ?? dto.paidAt
        : dto.revenueDate ?? dto.paidAt;
    await this.lock.assertDateEditable(attribution);

    const payment = await this.prisma.payment.create({
      data: {
        customerId: customer.id,
        employeeId,
        amount: dto.amount,
        paidAt,
        revenueDate: dto.revenueDate ? parseDateOnly(dto.revenueDate) : null,
        method: dto.method?.trim() || null,
        note: dto.note?.trim() || null,
        createdById: user.id,
        updatedById: user.id,
      },
      include: paymentInclude,
    });

    await this.audit.log({
      actor: user,
      entity: 'Payment',
      entityId: payment.id,
      action: 'CREATE',
      after: { ...payment, paidAt: formatDateOnly(payment.paidAt) },
    });
    return payment;
  }

  async update(id: string, dto: UpdatePaymentDto, user: AuthUser) {
    const existing = await this.prisma.payment.findUnique({
      where: { id },
      include: { customer: { select: { employeeId: true, revenueDate: true } } },
    });
    if (!existing) throw new NotFoundException('Không tìm thấy khoản thu');
    await this.scope.assertEmployeeAccess(user, existing.customer.employeeId);
    if (existing.status === 'VOID') {
      throw new BadRequestException('Khoản thu đã hủy, không thể chỉnh sửa');
    }

    const oldAttribution = await this.attributionDate(existing);
    await this.lock.assertDateEditable(oldAttribution);

    const newPaidAt = dto.paidAt ? startOfDayVN(dto.paidAt) : existing.paidAt;
    const newRevenueDate =
      dto.revenueDate !== undefined
        ? dto.revenueDate
          ? parseDateOnly(dto.revenueDate)
          : null
        : existing.revenueDate;
    const mode = await this.settings.getRevenueDateMode();
    const newAttribution =
      mode === 'CUSTOMER_DATE'
        ? formatDateOnly(existing.customer.revenueDate) ??
          formatDateOnly(newRevenueDate) ??
          localDateString(newPaidAt)
        : formatDateOnly(newRevenueDate) ?? localDateString(newPaidAt);
    await this.lock.assertDateEditable(newAttribution);

    const payment = await this.prisma.payment.update({
      where: { id },
      data: {
        ...(dto.amount !== undefined ? { amount: dto.amount } : {}),
        ...(dto.paidAt ? { paidAt: newPaidAt } : {}),
        ...(dto.revenueDate !== undefined ? { revenueDate: newRevenueDate } : {}),
        ...(dto.method !== undefined ? { method: dto.method?.trim() || null } : {}),
        ...(dto.note !== undefined ? { note: dto.note?.trim() || null } : {}),
        updatedById: user.id,
      },
      include: paymentInclude,
    });

    await this.audit.log({
      actor: user,
      entity: 'Payment',
      entityId: id,
      action: 'UPDATE',
      before: {
        ...existing,
        paidAt: formatDateOnly(existing.paidAt),
        revenueDate: formatDateOnly(existing.revenueDate),
      },
      after: { ...payment, paidAt: formatDateOnly(payment.paidAt) },
    });
    return payment;
  }

  async void(id: string, user: AuthUser) {
    const existing = await this.prisma.payment.findUnique({
      where: { id },
      include: { customer: { select: { employeeId: true, revenueDate: true } } },
    });
    if (!existing) throw new NotFoundException('Không tìm thấy khoản thu');
    await this.scope.assertEmployeeAccess(user, existing.customer.employeeId);
    if (existing.status === 'VOID') throw new BadRequestException('Khoản thu đã được hủy trước đó');

    const attribution = await this.attributionDate(existing);
    await this.lock.assertDateEditable(attribution);

    const payment = await this.prisma.payment.update({
      where: { id },
      data: { status: 'VOID', voidedAt: new Date(), updatedById: user.id },
      include: paymentInclude,
    });

    await this.audit.log({
      actor: user,
      entity: 'Payment',
      entityId: id,
      action: 'VOID',
      before: { ...existing, paidAt: formatDateOnly(existing.paidAt) },
      after: { status: 'VOID', voidedAt: payment.voidedAt },
    });
    return payment;
  }
}
