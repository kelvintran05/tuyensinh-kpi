import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.module';
import { ScopeService } from '../scope/scope.module';
import { AuthUser } from '../common/types';
import { CreateTeamDto, UpdateTeamDto } from './dto';

const teamInclude = {
  members: {
    include: {
      employee: { select: { id: true, code: true, fullName: true, status: true } },
    },
  },
  _count: { select: { members: true } },
} satisfies Prisma.TeamInclude;

@Injectable()
export class TeamsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly scope: ScopeService,
  ) {}

  list(user: AuthUser) {
    const accessible = this.scope.getAccessibleTeamIds(user);
    return accessible.then((teamIds) =>
      this.prisma.team.findMany({
        where: teamIds !== null ? { id: { in: teamIds } } : {},
        include: teamInclude,
        orderBy: { name: 'asc' },
      }),
    );
  }

  async create(dto: CreateTeamDto, actor: AuthUser) {
    const code = (dto.code?.trim() || (await this.generateCode())).toUpperCase();
    let memberIds = dto.memberIds ? Array.from(new Set(dto.memberIds)) : [];
    if (actor.role !== 'ADMIN') {
      const allowed = (await this.scope.getAccessibleEmployeeIds(actor)) ?? [];
      memberIds = memberIds.filter((id) => allowed.includes(id));
    }

    const team = await this.prisma.$transaction(async (tx) => {
      const created = await tx.team.create({
        data: { code, name: dto.name.trim(), description: dto.description?.trim() },
      });
      if (memberIds.length) {
        await tx.employeeTeamAssignment.createMany({
          data: memberIds.map((employeeId) => ({ employeeId, teamId: created.id })),
        });
      }
      return tx.team.findUniqueOrThrow({ where: { id: created.id }, include: teamInclude });
    });

    await this.audit.log({ actor, entity: 'Team', entityId: team.id, action: 'CREATE', after: team });
    return team;
  }

  async update(id: string, dto: UpdateTeamDto, actor: AuthUser) {
    const existing = await this.prisma.team.findUnique({ where: { id }, include: teamInclude });
    if (!existing) throw new NotFoundException('Không tìm thấy nhóm');
    if (actor.role === 'MANAGER') {
      const allowed = (await this.scope.getAccessibleTeamIds(actor)) ?? [];
      if (!allowed.includes(id)) throw new ForbiddenException('Bạn không có quyền sửa nhóm này');
    }
    if (dto.code) {
      const dup = await this.prisma.team.findUnique({ where: { code: dto.code.toUpperCase() } });
      if (dup && dup.id !== id) throw new BadRequestException('Mã nhóm đã tồn tại');
    }

    let memberIds = dto.memberIds ? Array.from(new Set(dto.memberIds)) : undefined;
    if (memberIds && actor.role !== 'ADMIN') {
      const allowed = (await this.scope.getAccessibleEmployeeIds(actor)) ?? [];
      const invalid = memberIds.filter((member) => !allowed.includes(member));
      if (invalid.length) throw new ForbiddenException('Bạn chỉ được thêm nhân viên trong phạm vi của mình');
    }

    const team = await this.prisma.$transaction(async (tx) => {
      await tx.team.update({
        where: { id },
        data: {
          ...(dto.code ? { code: dto.code.toUpperCase() } : {}),
          ...(dto.name ? { name: dto.name.trim() } : {}),
          ...(dto.description !== undefined ? { description: dto.description?.trim() || null } : {}),
        },
      });
      if (memberIds) {
        await tx.employeeTeamAssignment.deleteMany({ where: { teamId: id } });
        if (memberIds.length) {
          await tx.employeeTeamAssignment.createMany({
            data: memberIds.map((employeeId) => ({ employeeId, teamId: id })),
          });
        }
      }
      return tx.team.findUniqueOrThrow({ where: { id }, include: teamInclude });
    });

    await this.audit.log({ actor, entity: 'Team', entityId: id, action: 'UPDATE', before: existing, after: team });
    return team;
  }

  async remove(id: string, actor: AuthUser) {
    const team = await this.prisma.team.findUnique({
      where: { id },
      include: { _count: { select: { kpiTargets: true } } },
    });
    if (!team) throw new NotFoundException('Không tìm thấy nhóm');
    if (team._count.kpiTargets > 0) {
      throw new BadRequestException('Nhóm đang được gán KPI, không thể xóa');
    }
    await this.prisma.team.delete({ where: { id } });
    await this.audit.log({ actor, entity: 'Team', entityId: id, action: 'DELETE', before: team });
    return { message: 'Đã xóa nhóm' };
  }

  private async generateCode(): Promise<string> {
    const count = await this.prisma.team.count();
    return `NH${String(count + 1).padStart(2, '0')}`;
  }
}
