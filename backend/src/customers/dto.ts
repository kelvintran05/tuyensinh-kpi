import { Type } from 'class-transformer';
import {
  IsDateString,
  IsEnum,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Matches,
  Min,
} from 'class-validator';
import { CustomerStatus } from '@prisma/client';

export const CUSTOMER_SORT_FIELDS = ['registeredAt', 'fullName', 'createdAt', 'code', 'phone'] as const;

export class CreateKpiEntryDto {
  @IsDateString({}, { message: 'Ngày ghi nhận không hợp lệ' })
  date: string;

  @IsString()
  @IsNotEmpty({ message: 'Cần chọn nhân viên' })
  employeeId: string;

  @IsString()
  @IsNotEmpty({ message: 'Tên khách hàng không được để trống' })
  @MaxLength(200)
  customerName: string;

  @IsString()
  @MaxLength(200)
  course: string;

  @IsIn(['A', 'B', 'C', 'D', 'E', 'F'], { message: 'Mức độ tư vấn phải từ A đến F' })
  levelCode: string;

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'Tiền đã thu không hợp lệ' })
  @Min(0, { message: 'Tiền đã thu không thể âm' })
  @Max(9999999999999.99)
  amount: number;
}

export class UpdateKpiEntryDto extends CreateKpiEntryDto {}

export class QueryKpiEntriesDto {
  @IsOptional()
  @IsDateString({}, { message: 'Ngày bắt đầu không hợp lệ' })
  from?: string;

  @IsOptional()
  @IsDateString({}, { message: 'Ngày kết thúc không hợp lệ' })
  to?: string;

  @IsOptional()
  @IsString()
  employeeId?: string;
}

export class QueryMonthlyKpiTargetDto {
  @IsString()
  @Matches(/^\d{4}-(0[1-9]|1[0-2])$/, { message: 'Tháng không hợp lệ' })
  month: string;
}

export class SetMonthlyKpiTargetDto extends QueryMonthlyKpiTargetDto {
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'KPI mục tiêu không hợp lệ' })
  @Min(0, { message: 'KPI mục tiêu không thể âm' })
  @Max(9999999999999.99)
  amount: number;
}

export class CreateCustomerDto {
  @IsOptional()
  @IsDateString({}, { message: 'Ngày ghi nhận không hợp lệ' })
  registeredAt?: string;

  @IsOptional()
  @IsString()
  employeeId?: string;

  @IsString({ message: 'Họ tên khách hàng không được để trống' })
  fullName: string;

  @IsString({ message: 'Số điện thoại không được để trống' })
  @Matches(/^[0-9+().\s-]{8,20}$/, { message: 'Số điện thoại không hợp lệ' })
  phone: string;

  @IsOptional()
  @IsString()
  email?: string;

  @IsOptional()
  @IsString()
  address?: string;

  @IsOptional()
  @IsString()
  identityNumber?: string;

  @IsOptional()
  @IsString()
  source?: string;

  @IsOptional()
  @IsString()
  course?: string;

  @IsOptional()
  @IsString()
  educationType?: string;

  @IsOptional()
  @IsString()
  consultationLevelId?: string;

  @IsOptional()
  @IsDateString({}, { message: 'Ngày tính doanh thu không hợp lệ' })
  revenueDate?: string;

  @IsOptional()
  @IsEnum(CustomerStatus, { message: 'Trạng thái không hợp lệ' })
  status?: CustomerStatus;

  @IsOptional()
  @IsString()
  notes?: string;
}

export class UpdateCustomerDto {
  @IsOptional()
  @IsDateString({}, { message: 'Ngày ghi nhận không hợp lệ' })
  registeredAt?: string;

  @IsOptional()
  @IsString()
  employeeId?: string;

  @IsOptional()
  @IsString()
  fullName?: string;

  @IsOptional()
  @Matches(/^[0-9+().\s-]{8,20}$/, { message: 'Số điện thoại không hợp lệ' })
  phone?: string;

  @IsOptional()
  @IsString()
  email?: string;

  @IsOptional()
  @IsString()
  address?: string;

  @IsOptional()
  @IsString()
  identityNumber?: string;

  @IsOptional()
  @IsString()
  source?: string;

  @IsOptional()
  @IsString()
  course?: string;

  @IsOptional()
  @IsString()
  educationType?: string;

  @IsOptional()
  @IsString()
  consultationLevelId?: string;

  @IsOptional()
  @IsDateString({}, { message: 'Ngày tính doanh thu không hợp lệ' })
  revenueDate?: string;

  @IsOptional()
  @IsEnum(CustomerStatus, { message: 'Trạng thái không hợp lệ' })
  status?: CustomerStatus;

  @IsOptional()
  @IsString()
  notes?: string;
}

export class TransferCustomerDto {
  @IsString({ message: 'Cần chọn nhân viên nhận bàn giao' })
  toEmployeeId: string;

  @IsOptional()
  @IsString()
  note?: string;
}

export class QueryCustomerDto {
  @IsOptional()
  @IsString()
  search?: string;

  @IsOptional()
  @IsString()
  source?: string;

  @IsOptional()
  @IsString()
  employeeId?: string;

  @IsOptional()
  @IsString()
  teamId?: string;

  @IsOptional()
  @IsString()
  course?: string;

  @IsOptional()
  @IsString()
  educationType?: string;

  @IsOptional()
  @IsString()
  levelId?: string;

  @IsOptional()
  @IsString()
  levelCode?: string;

  @IsOptional()
  @IsEnum(CustomerStatus)
  status?: CustomerStatus;

  @IsOptional()
  @IsDateString()
  from?: string;

  @IsOptional()
  @IsDateString()
  to?: string;

  @IsOptional()
  @IsIn(CUSTOMER_SORT_FIELDS)
  sortBy?: (typeof CUSTOMER_SORT_FIELDS)[number];

  @IsOptional()
  @IsIn(['asc', 'desc'])
  sortOrder?: 'asc' | 'desc';

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  pageSize?: number = 20;
}

export class DuplicateCheckDto {
  @IsOptional()
  @IsString()
  phone?: string;

  @IsOptional()
  @IsString()
  identityNumber?: string;

  @IsOptional()
  @IsString()
  excludeId?: string;
}
