import { Controller, Get, Query, Res } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Response } from 'express';
import { CurrentUser } from '../common/decorators';
import { AuthUser } from '../common/types';
import { AnalyticsQueryDto } from '../analytics/dto';
import { ExportKpiEntriesDto, ExportReportDto } from './dto';
import { ReportsService } from './reports.service';

@ApiBearerAuth()
@ApiTags('Reports')
@Controller('reports')
export class ReportsController {
  constructor(private readonly reportsService: ReportsService) {}

  @Get('summary')
  summary(@CurrentUser() user: AuthUser, @Query() query: AnalyticsQueryDto) {
    return this.reportsService.summary(query, user);
  }

  @Get('options')
  options(@CurrentUser() user: AuthUser) {
    return this.reportsService.options(user);
  }

  @Get('kpi-entries/export')
  async exportKpiEntries(
    @CurrentUser() user: AuthUser,
    @Query() query: ExportKpiEntriesDto,
    @Res() res: Response,
  ) {
    const { buffer, filename } = await this.reportsService.exportKpiEntries(query, user);
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Content-Length', buffer.length.toString());
    res.send(buffer);
  }

  @Get('export')
  async export(
    @CurrentUser() user: AuthUser,
    @Query() query: ExportReportDto,
    @Res() res: Response,
  ) {
    const { buffer, filename } = await this.reportsService.export(query, user);
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Content-Length', buffer.length.toString());
    res.send(buffer);
  }
}
