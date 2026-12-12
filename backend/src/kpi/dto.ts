import { Type } from 'class-transformer';
import {
  IsArray,
  IsDateString,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Min,
  ValidateNested,
} from 'class-validator';

export class CreateKpiYearDto {
  @IsString({ message: 'Tên kỳ KPI năm không được để trống' })
  name: string;

  @Type(() => Number)
  @IsInt({ message: 'Năm không hợp lệ' })
  @Min(2000, { message: 'Năm không hợp lệ' })
  year: number;

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'Chỉ tiêu doanh thu không hợp lệ' })
  @Min(0, { message: 'Chỉ tiêu doanh thu không được âm' })
  totalTarget: number;

  @IsOptional()
  @IsString()
  note?: string;
}

export class UpdateKpiYearDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  totalTarget?: number;

  @IsOptional()
  @IsString()
  note?: string;
}

export class CreateKpiPeriodDto {
  @IsString({ message: 'Cần chọn KPI năm' })
  kpiYearId: string;

  @IsString({ message: 'Tên kỳ KPI không được để trống' })
  name: string;

  @IsDateString({}, { message: 'Ngày bắt đầu không hợp lệ' })
  startDate: string;

  @IsDateString({}, { message: 'Ngày kết thúc không hợp lệ' })
  endDate: string;

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'Chỉ tiêu kỳ không hợp lệ' })
  @Min(0, { message: 'Chỉ tiêu kỳ không được âm' })
  targetAmount: number;

  @IsOptional()
  @IsString()
  note?: string;
}

export class UpdateKpiPeriodDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsDateString({}, { message: 'Ngày bắt đầu không hợp lệ' })
  startDate?: string;

  @IsOptional()
  @IsDateString({}, { message: 'Ngày kết thúc không hợp lệ' })
  endDate?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  targetAmount?: number;

  @IsOptional()
  @IsString()
  note?: string;
}

export class KpiTargetItemDto {
  @IsOptional()
  @IsString()
  employeeId?: string;

  @IsOptional()
  @IsString()
  teamId?: string;

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'Chỉ tiêu phân bổ không hợp lệ' })
  @Min(0, { message: 'Chỉ tiêu phân bổ không được âm' })
  amount: number;
}

export class SetKpiTargetsDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => KpiTargetItemDto)
  targets: KpiTargetItemDto[];
}

export class QueryKpiPeriodDto {
  @IsOptional()
  @IsString()
  yearId?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  year?: number;
}
