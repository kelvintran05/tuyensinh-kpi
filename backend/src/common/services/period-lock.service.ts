import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Global,
  Injectable,
  Module,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { parseDateOnly, formatDateOnly, todayVN } from '../utils/date.util';

/**
 * Chặn mọi thay đổi dữ liệu (khoản thu / ngày tính doanh thu) rơi vào kỳ KPI đã đóng.
 */
@Injectable()
export class PeriodLockService {
  constructor(private readonly prisma: PrismaService) {}

  async findClosedPeriodForDate(date: string) {
    return this.prisma.kpiPeriod.findFirst({
      where: {
        status: 'CLOSED',
        startDate: { lte: parseDateOnly(date) },
        endDate: { gte: parseDateOnly(date) },
      },
      select: { id: true, name: true, startDate: true, endDate: true },
    });
  }

  async assertDateEditable(date: string): Promise<void> {
    const locked = await this.findClosedPeriodForDate(date);
    if (locked) {
      throw new BadRequestException(
        `Kỳ KPI "${locked.name}" (${formatDateOnly(locked.startDate)} → ${formatDateOnly(
          locked.endDate,
        )}) đã khóa. Chỉ quản trị viên được mở khóa trước khi chỉnh sửa.`,
      );
    }
  }
}

@Global()
@Module({
  providers: [PeriodLockService],
  exports: [PeriodLockService],
})
export class PeriodLockModule {}
