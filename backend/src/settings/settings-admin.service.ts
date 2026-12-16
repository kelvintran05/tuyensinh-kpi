import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.module';
import { AuthUser } from '../common/types';
import { SettingsService } from './settings-core.module';
import {
  CreateConsultationLevelDto,
  CreateCourseCatalogDto,
  UpdateConsultationLevelDto,
  UpdateCourseCatalogDto,
} from './dto';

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

  listCourses(includeInactive = true) {
    return this.prisma.courseCatalog.findMany({
      where: includeInactive ? undefined : { isActive: true },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });
  }

  async createCourse(dto: CreateCourseCatalogDto, user: AuthUser) {
    const educationType = dto.educationType.trim();
    const name = dto.name.trim();
    const label = dto.label.trim();
    if (!educationType || !name || !label) {
      throw new BadRequestException('Hệ đào tạo, tên khóa học và tên danh sách chọn không được để trống');
    }
    const existing = await this.prisma.courseCatalog.findUnique({ where: { label } });
    if (existing) throw new ConflictException('Tên khóa học trong danh sách chọn đã tồn tại');

    const course = await this.prisma.courseCatalog.create({
      data: {
        educationType,
        name,
        label,
        sortOrder: dto.sortOrder ?? 0,
        isActive: dto.isActive ?? true,
      },
    });
    await this.audit.log({
      actor: user,
      entity: 'CourseCatalog',
      entityId: course.id,
      action: 'CREATE',
      after: course,
    });
    return course;
  }

  async updateCourse(id: string, dto: UpdateCourseCatalogDto, user: AuthUser) {
    const existing = await this.prisma.courseCatalog.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Không tìm thấy khóa học');

    const educationType = dto.educationType !== undefined ? dto.educationType.trim() : undefined;
    const name = dto.name !== undefined ? dto.name.trim() : undefined;
    const label = dto.label !== undefined ? dto.label.trim() : undefined;
    if (
      (educationType !== undefined && !educationType) ||
      (name !== undefined && !name) ||
      (label !== undefined && !label)
    ) {
      throw new BadRequestException('Hệ đào tạo, tên khóa học và tên danh sách chọn không được để trống');
    }
    if (label && label !== existing.label) {
      const dup = await this.prisma.courseCatalog.findUnique({ where: { label } });
      if (dup) throw new ConflictException('Tên khóa học trong danh sách chọn đã tồn tại');
    }

    const course = await this.prisma.$transaction(async (tx) => {
      if (label && label !== existing.label) {
        await tx.customer.updateMany({
          where: { course: existing.label },
          data: { course: label },
        });
      }
      return tx.courseCatalog.update({
        where: { id },
        data: {
          ...(educationType !== undefined ? { educationType } : {}),
          ...(name !== undefined ? { name } : {}),
          ...(label !== undefined ? { label } : {}),
          ...(dto.sortOrder !== undefined ? { sortOrder: dto.sortOrder } : {}),
          ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
        },
      });
    });
    await this.audit.log({
      actor: user,
      entity: 'CourseCatalog',
      entityId: id,
      action: 'UPDATE',
      before: existing,
      after: course,
    });
    return course;
  }

  async deleteCourse(id: string, user: AuthUser) {
    const existing = await this.prisma.courseCatalog.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Không tìm thấy khóa học');
    const used = await this.prisma.customer.count({ where: { course: existing.label } });
    if (used > 0) {
      throw new BadRequestException(
        `Khóa học đang được dùng cho ${used} khách hàng. Hãy chuyển sang ngưng sử dụng thay vì xóa.`,
      );
    }
    await this.prisma.courseCatalog.delete({ where: { id } });
    await this.audit.log({
      actor: user,
      entity: 'CourseCatalog',
      entityId: id,
      action: 'DELETE',
      before: existing,
    });
    return { message: 'Đã xóa khóa học' };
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
