import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.module';
import { AuthUser } from '../common/types';
import { SettingsService } from './settings-core.module';
import { CreateConsultationLevelDto, UpdateConsultationLevelDto } from './dto';

const ALLOWED_SETTINGS = new Set([
  'revenueDateMode',
  'educationTypes',
  'duplicateCheckMode',
  'organizationName',
]);

@Injectable()
export class SettingsAdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly settings: SettingsService,
    private readonly audit: AuditService,
  ) {}

  getAll() {
    return this.settings.getAll();
  }

  async set(key: string, value: unknown, user: AuthUser) {
    if (!ALLOWED_SETTINGS.has(key)) {
      throw new BadRequestException('Cấu hình không được phép thay đổi');
    }

    if (key === 'revenueDateMode') {
      if (value !== 'PAYMENT_DATE' && value !== 'CUSTOMER_DATE') {
        throw new BadRequestException('Cách tính ngày doanh thu không hợp lệ');
      }
    }
    if (key === 'duplicateCheckMode' && value !== 'warn' && value !== 'block') {
      throw new BadRequestException('Chế độ kiểm tra trùng không hợp lệ');
    }
    if (key === 'educationTypes') {
      if (
        !Array.isArray(value) ||
        value.length === 0 ||
        value.some((v) => typeof v !== 'string' || !v.trim())
      ) {
        throw new BadRequestException('Danh sách hệ đào tạo phải là mảng chuỗi không rỗng');
      }
    }
    if (key === 'organizationName' && (typeof value !== 'string' || !value.trim())) {
      throw new BadRequestException('Tên đơn vị không hợp lệ');
    }

    await this.settings.set(key, value as Prisma.InputJsonValue, user);
    await this.audit.log({
      actor: user,
      entity: 'Setting',
      entityId: key,
      action: 'UPDATE',
      after: { key, value },
    });
    return { key, value };
  }

  listLevels(includeInactive = true) {
    return this.prisma.consultationLevel.findMany({
      where: includeInactive ? undefined : { isActive: true },
      orderBy: [{ sortOrder: 'asc' }, { code: 'asc' }],
      include: { _count: { select: { customers: true } } },
    });
  }

  async createLevel(dto: CreateConsultationLevelDto, user: AuthUser) {
    const existing = await this.prisma.consultationLevel.findUnique({ where: { code: dto.code } });
    if (existing) throw new ConflictException('Mã mức độ tư vấn đã tồn tại');

    const level = await this.prisma.consultationLevel.create({
      data: {
        code: dto.code.toUpperCase(),
        name: dto.name.trim(),
        description: dto.description?.trim() || null,
        color: dto.color ?? '#64748b',
        sortOrder: dto.sortOrder ?? 0,
        isActive: dto.isActive ?? true,
      },
    });
    await this.audit.log({ actor: user, entity: 'ConsultationLevel', entityId: level.id, action: 'CREATE', after: level });
    return level;
  }

  async updateLevel(id: string, dto: UpdateConsultationLevelDto, user: AuthUser) {
    const existing = await this.prisma.consultationLevel.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Không tìm thấy mức độ tư vấn');
    if (dto.code && dto.code.toUpperCase() !== existing.code) {
      const dup = await this.prisma.consultationLevel.findUnique({
        where: { code: dto.code.toUpperCase() },
      });
      if (dup) throw new ConflictException('Mã mức độ tư vấn đã tồn tại');
    }

    const level = await this.prisma.consultationLevel.update({
      where: { id },
      data: {
        ...(dto.code ? { code: dto.code.toUpperCase() } : {}),
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(dto.description !== undefined ? { description: dto.description?.trim() || null } : {}),
        ...(dto.color !== undefined ? { color: dto.color } : {}),
        ...(dto.sortOrder !== undefined ? { sortOrder: dto.sortOrder } : {}),
        ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
      },
    });
    await this.audit.log({
      actor: user,
      entity: 'ConsultationLevel',
      entityId: id,
      action: 'UPDATE',
      before: existing,
      after: level,
    });
    return level;
  }

  async deleteLevel(id: string, user: AuthUser) {
    const existing = await this.prisma.consultationLevel.findUnique({
      where: { id },
      include: { _count: { select: { customers: true } } },
    });
    if (!existing) throw new NotFoundException('Không tìm thấy mức độ tư vấn');
    if (existing._count.customers > 0) {
      throw new BadRequestException('Mức độ đang được dùng cho khách hàng, hãy chuyển sang ngưng hoạt động');
    }
    await this.prisma.consultationLevel.delete({ where: { id } });
    await this.audit.log({
      actor: user,
      entity: 'ConsultationLevel',
      entityId: id,
      action: 'DELETE',
      before: existing,
    });
    return { message: 'Đã xóa mức độ tư vấn' };
  }
}
