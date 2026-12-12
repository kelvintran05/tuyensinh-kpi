import { Global, Injectable, Module, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuthUser } from '../common/types';

export type RevenueDateMode = 'PAYMENT_DATE' | 'CUSTOMER_DATE';
export type DuplicateCheckMode = 'warn' | 'block';

export const DEFAULT_SETTINGS = {
  revenueDateMode: 'PAYMENT_DATE' as RevenueDateMode,
  educationTypes: ['Trung cấp', 'Sơ cấp/Ngắn hạn', 'Liên thông', 'Khác'],
  duplicateCheckMode: 'warn' as DuplicateCheckMode,
  organizationName: 'Trường Trung cấp Nghề Demo',
};

@Injectable()
export class SettingsService {
  constructor(private readonly prisma: PrismaService) {}

  async getAll(): Promise<Record<string, unknown>> {
    const rows = await this.prisma.setting.findMany();
    const result: Record<string, unknown> = { ...DEFAULT_SETTINGS };
    for (const row of rows) result[row.key] = row.value;
    return result;
  }

  async get<T = unknown>(key: string, fallback?: T): Promise<T> {
    const row = await this.prisma.setting.findUnique({ where: { key } });
    if (!row) return (fallback !== undefined ? fallback : (DEFAULT_SETTINGS as Record<string, unknown>)[key]) as T;
    return row.value as T;
  }

  async getRevenueDateMode(): Promise<RevenueDateMode> {
    const value = await this.get<string>('revenueDateMode', 'PAYMENT_DATE');
    return value === 'CUSTOMER_DATE' ? 'CUSTOMER_DATE' : 'PAYMENT_DATE';
  }

  async getDuplicateCheckMode(): Promise<DuplicateCheckMode> {
    const value = await this.get<string>('duplicateCheckMode', 'warn');
    return value === 'block' ? 'block' : 'warn';
  }

  async getEducationTypes(): Promise<string[]> {
    const values = await this.get<string[]>('educationTypes', DEFAULT_SETTINGS.educationTypes);
    return Array.isArray(values) && values.length ? values : DEFAULT_SETTINGS.educationTypes;
  }

  async set(key: string, value: Prisma.InputJsonValue, user: AuthUser): Promise<void> {
    await this.prisma.setting.upsert({
      where: { key },
      create: { key, value, updatedById: user.id },
      update: { value, updatedById: user.id },
    });
  }

  async remove(key: string): Promise<void> {
    const existing = await this.prisma.setting.findUnique({ where: { key } });
    if (!existing) throw new NotFoundException('Không tìm thấy cấu hình');
    await this.prisma.setting.delete({ where: { key } });
  }
}

@Global()
@Module({
  providers: [SettingsService],
  exports: [SettingsService],
})
export class SettingsCoreModule {}
