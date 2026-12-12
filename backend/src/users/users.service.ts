import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.module';
import { AuthUser } from '../common/types';
import { ScopeService } from '../scope/scope.module';
import { CreateUserDto, UpdateUserDto } from './dto';

const publicUserSelect = {
  id: true,
  email: true,
  fullName: true,
  role: true,
  canConfigureKpi: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
  employee: { select: { id: true, code: true, fullName: true } },
} as const;

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly scope: ScopeService,
  ) {}

  async list(search?: string, actor?: AuthUser) {
    const q = search?.trim();
    const accessible =
      actor?.role === 'ADMIN'
        ? null
        : await this.scope.getAccessibleEmployeeIds(actor!);
    const employeeIds =
      accessible !== null
        ? await this.prisma.employee.findMany({
            where: { id: { in: accessible } },
            select: { userId: true },
          })
        : null;
    return this.prisma.user.findMany({
      where: {
        ...(employeeIds
          ? { id: { in: employeeIds.map((employee) => employee.userId).filter((id): id is string => !!id) } }
          : {}),
        ...(q
          ? {
              OR: [
                { email: { contains: q, mode: 'insensitive' } },
                { fullName: { contains: q, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      select: publicUserSelect,
      orderBy: { createdAt: 'desc' },
    });
  }

  async create(dto: CreateUserDto, actor: AuthUser) {
    if (actor.role === 'MANAGER' && dto.role !== 'STAFF') {
      throw new BadRequestException('Quản lý chỉ được tạo tài khoản nhân viên');
    }
    if (actor.role === 'MANAGER' && dto.canConfigureKpi) {
      throw new BadRequestException('Quản lý không được cấp quyền cấu hình KPI');
    }
    const email = dto.email.trim().toLowerCase();
    const exists = await this.prisma.user.findUnique({ where: { email } });
    if (exists) throw new BadRequestException('Email đã được sử dụng');

    const user = await this.prisma.user.create({
      data: {
        email,
        fullName: dto.fullName.trim(),
        passwordHash: await bcrypt.hash(dto.password, 10),
        role: dto.role,
        canConfigureKpi: dto.canConfigureKpi ?? false,
        isActive: dto.isActive ?? true,
      },
      select: publicUserSelect,
    });
    if (dto.employeeId) {
      if (actor.role === 'MANAGER') {
        const accessible = await this.scope.getAccessibleEmployeeIds(actor);
        if (accessible === null || !accessible.includes(dto.employeeId)) {
          throw new BadRequestException('Chỉ được liên kết nhân viên trong team');
        }
      }
      await this.prisma.employee.update({
        where: { id: dto.employeeId },
        data: { userId: user.id },
      });
    }

    await this.audit.log({ actor, entity: 'User', entityId: user.id, action: 'CREATE', after: user });
    return user;
  }

  async update(id: string, dto: UpdateUserDto, actor: AuthUser) {
    const existing = await this.prisma.user.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Không tìm thấy tài khoản');
    if (actor.role === 'MANAGER') {
      if (dto.role && dto.role !== 'STAFF') throw new BadRequestException('Quản lý chỉ quản lý tài khoản nhân viên');
      if (dto.canConfigureKpi) throw new BadRequestException('Không thể cấp quyền cấu hình KPI');
      const accessible = await this.scope.getAccessibleEmployeeIds(actor);
      const employee = await this.prisma.employee.findUnique({ where: { userId: id }, select: { id: true } });
      if (!employee || (accessible !== null && !accessible.includes(employee.id))) {
        throw new BadRequestException('Tài khoản không thuộc team của bạn');
      }
    }

    if (id === actor.id && dto.isActive === false) {
      throw new BadRequestException('Không thể vô hiệu hóa tài khoản đang đăng nhập');
    }
    if (id === actor.id && dto.role && dto.role !== 'ADMIN') {
      throw new BadRequestException('Không thể tự hạ quyền của chính mình');
    }

    const data: Record<string, unknown> = {};
    if (dto.email !== undefined) {
      const email = dto.email.trim().toLowerCase();
      const dup = await this.prisma.user.findUnique({ where: { email } });
      if (dup && dup.id !== id) throw new BadRequestException('Email đã được sử dụng');
      data.email = email;
    }
    if (dto.fullName !== undefined) data.fullName = dto.fullName.trim();
    if (dto.role !== undefined) data.role = dto.role;
    if (dto.canConfigureKpi !== undefined) data.canConfigureKpi = dto.canConfigureKpi;
    if (dto.isActive !== undefined) data.isActive = dto.isActive;
    if (dto.password) data.passwordHash = await bcrypt.hash(dto.password, 10);

    const user = await this.prisma.user.update({ where: { id }, data, select: publicUserSelect });
    if (dto.employeeId !== undefined) {
      const employee = dto.employeeId
        ? await this.prisma.employee.findUnique({ where: { id: dto.employeeId }, select: { id: true, userId: true } })
        : null;
      if (dto.employeeId && !employee) throw new BadRequestException('Nhân viên không tồn tại');
      if (actor.role === 'MANAGER' && employee) {
        const accessible = await this.scope.getAccessibleEmployeeIds(actor);
        if (accessible === null || !accessible.includes(employee.id)) {
          throw new BadRequestException('Chỉ được liên kết nhân viên trong team');
        }
      }
      await this.prisma.employee.updateMany({
        where: { userId: id },
        data: { userId: null },
      });
      if (employee) {
        await this.prisma.employee.update({
          where: { id: employee.id },
          data: { userId: id },
        });
      }
    }
    await this.audit.log({
      actor,
      entity: 'User',
      entityId: id,
      action: 'UPDATE',
      before: { ...existing, passwordHash: undefined },
      after: user,
    });
    return user;
  }

  async remove(id: string, actor: AuthUser) {
    if (actor.role === 'MANAGER') {
      const accessible = await this.scope.getAccessibleEmployeeIds(actor);
      const employee = await this.prisma.employee.findUnique({ where: { userId: id }, select: { id: true } });
      if (!employee || (accessible !== null && !accessible.includes(employee.id))) {
        throw new BadRequestException('Tài khoản không thuộc team của bạn');
      }
    }
    if (id === actor.id) throw new BadRequestException('Không thể xóa tài khoản đang đăng nhập');
    const existing = await this.prisma.user.findUnique({
      where: { id },
      include: { employee: true },
    });
    if (!existing) throw new NotFoundException('Không tìm thấy tài khoản');
    if (existing.employee) {
      throw new BadRequestException(
        'Tài khoản đang gắn với nhân viên. Hãy ngưng hoạt động thay vì xóa.',
      );
    }
    await this.prisma.user.delete({ where: { id } });
    await this.audit.log({
      actor,
      entity: 'User',
      entityId: id,
      action: 'DELETE',
      before: { ...existing, passwordHash: undefined },
    });
    return { message: 'Đã xóa tài khoản' };
  }
}
