import { ForbiddenException, Global, Injectable, Module } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuthUser } from '../common/types';

@Injectable()
export class ScopeService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Trả về danh sách employeeId mà user được phép truy cập.
   * null = toàn bộ hệ thống (ADMIN).
   */
  async getAccessibleEmployeeIds(user: AuthUser): Promise<string[] | null> {
    if (user.role === 'ADMIN') return null;

    if (!user.employeeId) return [];

    if (user.role === 'MANAGER') {
      const memberships = await this.prisma.employeeTeamAssignment.findMany({
        where: { employeeId: user.employeeId },
        select: { teamId: true },
      });
      if (memberships.length === 0) return [user.employeeId];

      const members = await this.prisma.employeeTeamAssignment.findMany({
        where: { teamId: { in: memberships.map((m) => m.teamId) } },
        select: { employeeId: true },
      });
      return Array.from(new Set([user.employeeId, ...members.map((m) => m.employeeId)]));
    }

    return [user.employeeId];
  }

  async getAccessibleTeamIds(user: AuthUser): Promise<string[] | null> {
    if (user.role === 'ADMIN') return null;
    if (!user.employeeId) return [];
    const memberships = await this.prisma.employeeTeamAssignment.findMany({
      where: { employeeId: user.employeeId },
      select: { teamId: true },
    });
    return memberships.map((m) => m.teamId);
  }

  async assertEmployeeAccess(user: AuthUser, employeeId: string): Promise<void> {
    const ids = await this.getAccessibleEmployeeIds(user);
    if (ids !== null && !ids.includes(employeeId)) {
      throw new ForbiddenException('Bạn không có quyền truy cập dữ liệu của nhân viên này');
    }
  }

  /** Nhân viên chỉ được thao tác trên khách hàng của mình, quản lý trong phạm vi nhóm */
  async employeeFilter(user: AuthUser): Promise<{ employeeId?: { in: string[] } }> {
    const ids = await this.getAccessibleEmployeeIds(user);
    if (ids === null) return {};
    return { employeeId: { in: ids } };
  }

  isKpiConfigAllowed(user: AuthUser): boolean {
    return user.role === 'ADMIN' || (user.role === 'MANAGER' && user.canConfigureKpi);
  }

  assertKpiConfigAllowed(user: AuthUser): void {
    if (!this.isKpiConfigAllowed(user)) {
      throw new ForbiddenException('Bạn không có quyền cấu hình KPI');
    }
  }
}

@Global()
@Module({
  providers: [ScopeService],
  exports: [ScopeService],
})
export class ScopeModule {}
