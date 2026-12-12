import { Global, Injectable, Logger, Module } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditController } from './audit.controller';
import { AuthUser } from '../common/types';

function toJsonSafe(value: unknown): Prisma.InputJsonValue | undefined {
  if (value === undefined || value === null) return undefined;
  try {
    return JSON.parse(
      JSON.stringify(value, (_key, val) => {
        if (typeof val === 'bigint') return val.toString();
        return val;
      }),
    ) as Prisma.InputJsonValue;
  } catch {
    return undefined;
  }
}

@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(private readonly prisma: PrismaService) {}

  async log(params: {
    actor?: AuthUser | null;
    entity: string;
    entityId?: string | null;
    action: string;
    before?: unknown;
    after?: unknown;
    ip?: string | null;
  }): Promise<void> {
    try {
      await this.prisma.auditLog.create({
        data: {
          entity: params.entity,
          entityId: params.entityId ?? null,
          action: params.action,
          actorId: params.actor?.id ?? null,
          actorName: params.actor?.fullName ?? 'Hệ thống',
          before: toJsonSafe(params.before),
          after: toJsonSafe(params.after),
          ip: params.ip ?? null,
        },
      });
    } catch (error) {
      this.logger.warn(`Không ghi được audit log: ${(error as Error).message}`);
    }
  }
}

@Global()
@Module({
  controllers: [AuditController],
  providers: [AuditService],
  exports: [AuditService],
})
export class AuditModule {}
