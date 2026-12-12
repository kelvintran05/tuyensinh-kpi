import { IsDateString, IsIn, IsInt, IsOptional, IsString } from 'class-validator';
import { Type } from 'class-transformer';

export class AnalyticsQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Năm không hợp lệ' })
  year?: number;

  @IsOptional()
  @IsString()
  periodId?: string;

  @IsOptional()
  @IsDateString({}, { message: 'Từ ngày không hợp lệ' })
  from?: string;

  @IsOptional()
  @IsDateString({}, { message: 'Đến ngày không hợp lệ' })
  to?: string;

  @IsOptional()
  @IsString()
  employeeId?: string;

  @IsOptional()
  @IsString()
  teamId?: string;

  @IsOptional()
  @IsString()
  educationType?: string;

  @IsOptional()
  @IsString()
  course?: string;

  @IsOptional()
  @IsString()
  levelId?: string;

  @IsOptional()
  @IsString()
  levelCode?: string;
}

export class DetailsQueryDto extends AnalyticsQueryDto {
  @IsOptional()
  @IsIn(['customers', 'payments'])
  kind?: 'customers' | 'payments' = 'customers';
}
