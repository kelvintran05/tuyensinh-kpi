import { IsIn, IsOptional } from 'class-validator';
import { AnalyticsQueryDto } from '../analytics/dto';
import { QueryKpiEntriesDto } from '../customers/dto';

export const REPORT_TYPES = ['kpi', 'employees', 'customers', 'payments', 'levels'] as const;
export type ReportType = (typeof REPORT_TYPES)[number];

export class ExportReportDto extends AnalyticsQueryDto {
  @IsIn(REPORT_TYPES as unknown as string[], { message: 'Loại báo cáo không hợp lệ' })
  type: ReportType;
}

export class ExportKpiEntriesDto extends QueryKpiEntriesDto {}

export class ReportQueryDto extends AnalyticsQueryDto {
  @IsOptional()
  format?: string;
}
