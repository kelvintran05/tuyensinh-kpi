import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { EmployeeStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.module';
import { ScopeService } from '../scope/scope.module';
import { AuthUser } from '../common/types';
import { parseDateOnly, formatDateOnly } from '../common/utils/date.util';
import { CreateEmployeeDto, QueryEmployeeDto, UpdateEmployeeDto } from './dto';

const employeeInclude = {
  user: {
    select: {
      id: true,
      email: true,
      role: true,
      canConfigureKpi: true,
      isActive: true,
    },
  },
  teamAssignments: {
    include: { team: { select: { id: true, code: true, name: true } } },
  },
} satisfies Prisma.EmployeeInclude;

@Injectable()
export class EmployeesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly scope: ScopeService,
  ) {}

  async list(user: AuthUser, query: QueryEmployeeDto) {
    const page = query.page ?? 1;
    const pageSize = Math.min(query.pageSize ?? 20, 200);
    const accessible = await this.scope.getAccessibleEmployeeIds(user);

    const where: Prisma.EmployeeWhereInput = {
      ...(accessible !== null ? { id: { in: accessible } } : {}),
      ...(query.status ? { status: query.status } : {}),
      ...(query.teamId ? { teamAssignments: { some: { teamId: query.teamId } } } : {}),
      ...(query.search
        ? {
            OR: [
              { fullName: { contains: query.search, mode: 'insensitive' } },
              { code: { contains: query.search, mode: 'insensitive' } },
              { phone: { contains: query.search } },
              { email: { contains: query.search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [total, data] = await this.prisma.$transaction([
      this.prisma.employee.count({ where }),
      this.prisma.employee.findMany({
        where,
        include: employeeInclude,
        orderBy: [{ status: 'asc' }, { fullName: 'asc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);

    return {
      data,
      meta: { page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)) },
    };
  }

  async options(user: AuthUser) {
    const accessible = await this.scope.getAccessibleEmployeeIds(user);
    return this.prisma.employee.findMany({
      where: accessible !== null ? { id: { in: accessible } } : {},
      select: {
        id: true,
        code: true,
        fullName: true,
        status: true,
        teamAssignments: { select: { teamId: true } },
      },
      orderBy: [{ status: 'asc' }, { fullName: 'asc' }],
    });
  }

  async findOne(user: AuthUser, id: string) {
    await this.scope.assertEmployeeAccess(user, id);
    const employee = await this.prisma.employee.findUnique({
      where: { id },
      include: {
        ...employeeInclude,
        customers: {
          select: { id: true, code: true, fullName: true, status: true },
          orderBy: { createdAt: 'desc' },
          take: 20,
        },
      },
    });
    if (!employee) throw new NotFoundException('Không tìm thấy nhân viên');
    return employee;
  }

  private async generateCode(): Promise<string> {
    const count = await this.prisma.employee.count();
    let n = count + 1;
    for (let i = 0; i < 100; i++) {
      const code = `NV${String(n).padStart(4, '0')}`;
      const exists = await this.prisma.employee.findUnique({ where: { code } });
      if (!exists) return code;
      n++;
    }
    return `NV${Date.now()}`;
  }

  private async resolveTeamIds(user: AuthUser, teamIds?: string[]): Promise<string[] | undefined> {
    if (teamIds === undefined) return undefined;
    const unique = Array.from(new Set(teamIds));
    if (unique.length === 0) return [];
    const teams = await this.prisma.team.findMany({ where: { id: { in: unique } }, select: { id: true } });
    if (teams.length !== unique.length) throw new BadRequestException('Nhóm không tồn tại');
    if (user.role !== 'ADMIN') {
      const allowed = (await this.scope.getAccessibleTeamIds(user)) ?? [];
      const invalid = unique.filter((id) => !allowed.includes(id));
      if (invalid.length) throw new ForbiddenException('Bạn chỉ được gán nhân viên vào nhóm của mình');
    }
    return unique;
  }

  private async handleAccount(
    tx: Prisma.TransactionClient,
    employeeId: string | null,
    fullName: string,
    status: EmployeeStatus,
    account: CreateEmployeeDto['account'],
    actor: AuthUser,
  ): Promise<string | null> {
    if (!account) return employeeId ? (await tx.employee.findUnique({ where: { id: employeeId } }))?.userId ?? null : null;

    const email = account.email.trim().toLowerCase();
    const existing = await tx.user.findUnique({ where: { email } });
    const linkedUserId = employeeId
      ? (await tx.employee.findUnique({ where: { id: employeeId }, select: { userId: true } }))?.userId ?? null
      : null;

    if (existing && existing.id !== linkedUserId) {
      throw new BadRequestException('Email tài khoản đã được sử dụng bởi người khác');
    }

    if (actor.role !== 'ADMIN') {
      const linkedUser = linkedUserId
        ? await tx.user.findUnique({
            where: { id: linkedUserId },
            select: { role: true, canConfigureKpi: true },
          })
        : null;
      const currentRole = linkedUser?.role ?? 'STAFF';
      const targetRole = account.role ?? currentRole;
      if (targetRole !== currentRole) {
        throw new ForbiddenException('Chỉ quản trị viên được thay đổi vai trò tài khoản');
      }
      const currentConfigure = linkedUser?.canConfigureKpi ?? false;
      const targetConfigure = account.canConfigureKpi ?? currentConfigure;
      if (targetConfigure !== currentConfigure) {
        throw new ForbiddenException('Chỉ quản trị viên được thay đổi quyền cấu hình KPI');
      }
    }

    const isActive = status === EmployeeStatus.ACTIVE ? account.isActive ?? true : false;

    if (existing) {
      await tx.user.update({
        where: { id: existing.id },
        data: {
          fullName,
          role: account.role ?? existing.role,
          canConfigureKpi: account.canConfigureKpi ?? existing.canConfigureKpi,
          isActive,
          ...(account.password ? { passwordHash: await bcrypt.hash(account.password, 10) } : {}),
        },
      });
      return existing.id;
    }

    if (!account.password) {
      throw new BadRequestException('Cần nhập mật khẩu khi tạo tài khoản đăng nhập mới');
    }

    const created = await tx.user.create({
      data: {
        email,
        fullName,
        passwordHash: await bcrypt.hash(account.password, 10),
        role: account.role ?? 'STAFF',
        canConfigureKpi: account.canConfigureKpi ?? false,
        isActive,
      },
    });
    void actor;
    return created.id;
  }

  async create(dto: CreateEmployeeDto, actor: AuthUser) {
    const teamIds = await this.resolveTeamIds(actor, dto.teamIds);
    const code = (dto.code?.trim() || (await this.generateCode())).toUpperCase();

    const employee = await this.prisma.$transaction(async (tx) => {
      const created = await tx.employee.create({
        data: {
          code,
          fullName: dto.fullName.trim(),
          email: dto.email?.trim().toLowerCase(),
          phone: dto.phone?.trim(),
          position: dto.position?.trim(),
          startDate: dto.startDate ? parseDateOnly(dto.startDate) : undefined,
          endDate: dto.endDate ? parseDateOnly(dto.endDate) : undefined,
          status: dto.status ?? EmployeeStatus.ACTIVE,
        },
      });

      if (teamIds && teamIds.length) {
        await tx.employeeTeamAssignment.createMany({
          data: teamIds.map((teamId) => ({ employeeId: created.id, teamId })),
        });
      }

      const userId = await this.handleAccount(
        tx,
        created.id,
        created.fullName,
        created.status,
        dto.account,
        actor,
      );
      if (userId) await tx.employee.update({ where: { id: created.id }, data: { userId } });

      return tx.employee.findUniqueOrThrow({ where: { id: created.id }, include: employeeInclude });
    });

    await this.audit.log({
      actor,
      entity: 'Employee',
      entityId: employee.id,
      action: 'CREATE',
      after: employee,
    });
    return employee;
  }

  async update(id: string, dto: UpdateEmployeeDto, actor: AuthUser) {
    const existing = await this.prisma.employee.findUnique({
      where: { id },
      include: { user: true, teamAssignments: true },
    });
    if (!existing) throw new NotFoundException('Không tìm thấy nhân viên');
    await this.scope.assertEmployeeAccess(actor, id);
    if (actor.role === 'STAFF' && actor.employeeId !== id) {
      throw new ForbiddenException('Bạn không có quyền sửa nhân viên khác');
    }

    const teamIds = await this.resolveTeamIds(actor, dto.teamIds);
    if (dto.code) {
      const dup = await this.prisma.employee.findUnique({ where: { code: dto.code.toUpperCase() } });
      if (dup && dup.id !== id) throw new BadRequestException('Mã nhân viên đã tồn tại');
    }
    if (dto.startDate && dto.endDate && dto.startDate > dto.endDate) {
      throw new BadRequestException('Ngày nghỉ việc phải sau ngày bắt đầu');
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const nextStatus = dto.status ?? existing.status;
      const data: Prisma.EmployeeUpdateInput = {
        ...(dto.code ? { code: dto.code.toUpperCase() } : {}),
        ...(dto.fullName ? { fullName: dto.fullName.trim() } : {}),
        ...(dto.email !== undefined ? { email: dto.email?.trim().toLowerCase() || null } : {}),
        ...(dto.phone !== undefined ? { phone: dto.phone?.trim() || null } : {}),
        ...(dto.position !== undefined ? { position: dto.position?.trim() || null } : {}),
        ...(dto.startDate !== undefined
          ? { startDate: dto.startDate ? parseDateOnly(dto.startDate) : null }
          : {}),
        ...(dto.endDate !== undefined
          ? { endDate: dto.endDate ? parseDateOnly(dto.endDate) : null }
          : {}),
        ...(dto.status ? { status: dto.status } : {}),
      };

      await tx.employee.update({ where: { id }, data });

      if (teamIds !== undefined) {
        await tx.employeeTeamAssignment.deleteMany({ where: { employeeId: id } });
        if (teamIds.length) {
          await tx.employeeTeamAssignment.createMany({
            data: teamIds.map((teamId) => ({ employeeId: id, teamId })),
          });
        }
      }

      if (dto.account) {
        const userId = await this.handleAccount(
          tx,
          id,
          dto.fullName?.trim() || existing.fullName,
          nextStatus,
          dto.account,
          actor,
        );
        if (userId) await tx.employee.update({ where: { id }, data: { userId } });
      } else if (dto.status && existing.userId) {
        await tx.user.update({
          where: { id: existing.userId },
          data: { isActive: nextStatus === EmployeeStatus.ACTIVE },
        });
      }

      return tx.employee.findUniqueOrThrow({ where: { id }, include: employeeInclude });
    });

    await this.audit.log({
      actor,
      entity: 'Employee',
      entityId: id,
      action: 'UPDATE',
      before: {
        ...existing,
        user: existing.user ? { ...existing.user, passwordHash: undefined } : null,
      },
      after: updated,
    });
    return updated;
  }

  async remove(id: string, actor: AuthUser) {
    const employee = await this.prisma.employee.findUnique({ where: { id } });
    if (!employee) throw new NotFoundException('Không tìm thấy nhân viên');
    await this.scope.assertEmployeeAccess(actor, id);

    const [customers, payments, targets] = await this.prisma.$transaction([
      this.prisma.customer.count({ where: { employeeId: id } }),
      this.prisma.payment.count({ where: { employeeId: id } }),
      this.prisma.kpiTarget.count({ where: { employeeId: id } }),
    ]);

    if (customers || payments || targets) {
      throw new BadRequestException(
        'Nhân viên đã có dữ liệu khách hàng/KPI. Hãy chuyển trạng thái sang "Ngưng hoạt động" thay vì xóa.',
      );
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.employeeTeamAssignment.deleteMany({ where: { employeeId: id } });
      await tx.employee.delete({ where: { id } });
      if (employee.userId) await tx.user.delete({ where: { id: employee.userId } });
    });

    await this.audit.log({
      actor,
      entity: 'Employee',
      entityId: id,
      action: 'DELETE',
      before: { ...employee, startDate: formatDateOnly(employee.startDate) },
    });
    return { message: 'Đã xóa nhân viên' };
  }
}
