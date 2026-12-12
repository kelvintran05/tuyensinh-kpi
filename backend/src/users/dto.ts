import { IsBoolean, IsEmail, IsEnum, IsOptional, IsString, MinLength } from 'class-validator';
import { Role } from '@prisma/client';

export class CreateUserDto {
  @IsEmail({}, { message: 'Email không hợp lệ' })
  email: string;

  @IsString({ message: 'Họ tên không hợp lệ' })
  fullName: string;

  @IsString({ message: 'Mật khẩu không hợp lệ' })
  @MinLength(6, { message: 'Mật khẩu tối thiểu 6 ký tự' })
  password: string;

  @IsEnum(Role, { message: 'Vai trò không hợp lệ' })
  role: Role;

  @IsOptional()
  @IsBoolean()
  canConfigureKpi?: boolean;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @IsOptional()
  @IsString()
  employeeId?: string;
}

export class UpdateUserDto {
  @IsOptional()
  @IsEmail({}, { message: 'Email không hợp lệ' })
  email?: string;

  @IsOptional()
  @IsString()
  fullName?: string;

  @IsOptional()
  @IsString()
  @MinLength(6, { message: 'Mật khẩu tối thiểu 6 ký tự' })
  password?: string;

  @IsOptional()
  @IsEnum(Role, { message: 'Vai trò không hợp lệ' })
  role?: Role;

  @IsOptional()
  @IsBoolean()
  canConfigureKpi?: boolean;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
 
  @IsOptional()
  @IsString()
  employeeId?: string;
}

export class QueryUserDto {
  @IsOptional()
  @IsString()
  search?: string;
}
