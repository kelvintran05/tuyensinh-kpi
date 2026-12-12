import { IsArray, IsOptional, IsString } from 'class-validator';

export class CreateTeamDto {
  @IsOptional()
  @IsString()
  code?: string;

  @IsString({ message: 'Tên nhóm không hợp lệ' })
  name: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  memberIds?: string[];
}

export class UpdateTeamDto {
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
  @IsArray()
  @IsString({ each: true })
  memberIds?: string[];
}
