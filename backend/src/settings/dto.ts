import { IsBoolean, IsDefined, IsHexColor, IsInt, IsOptional, IsString, Matches } from 'class-validator';
import { Type } from 'class-transformer';

export class UpdateSettingDto {
  @IsDefined({ message: 'Giá trị cấu hình không được để trống' })
  value: unknown;
}

export class CreateConsultationLevelDto {
  @IsString({ message: 'Mã mức độ không được để trống' })
  @Matches(/^[A-Za-z0-9_-]{1,10}$/, { message: 'Mã mức độ chỉ gồm chữ, số, gạch ngang' })
  code: string;

  @IsString({ message: 'Tên mức độ không được để trống' })
  name: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsHexColor({ message: 'Màu sắc không hợp lệ' })
  color?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  sortOrder?: number;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class UpdateConsultationLevelDto {
  @IsOptional()
  @IsString()
  code?: string;

  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsHexColor({ message: 'Màu sắc không hợp lệ' })
  color?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  sortOrder?: number;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
