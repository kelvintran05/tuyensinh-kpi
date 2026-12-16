import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { CurrentUser, Roles } from '../common/decorators';
import { AuthUser } from '../common/types';
import {
  CreateConsultationLevelDto,
  CreateCourseCatalogDto,
  UpdateConsultationLevelDto,
  UpdateCourseCatalogDto,
  UpdateSettingDto,
} from './dto';
import { SettingsAdminService } from './settings-admin.service';

@ApiBearerAuth()
@ApiTags('Settings')
@Controller('settings')
export class SettingsController {
  constructor(private readonly settingsService: SettingsAdminService) {}

  @Get()
  getAll() {
    return this.settingsService.getAll();
  }

  @Get('consultation-levels')
  levels(@Query('includeInactive') includeInactive?: string) {
    return this.settingsService.listLevels(includeInactive !== 'false');
  }

  @Roles(Role.ADMIN)
  @Post('consultation-levels')
  createLevel(@Body() dto: CreateConsultationLevelDto, @CurrentUser() user: AuthUser) {
    return this.settingsService.createLevel(dto, user);
  }

  @Roles(Role.ADMIN)
  @Patch('consultation-levels/:id')
  updateLevel(
    @Param('id') id: string,
    @Body() dto: UpdateConsultationLevelDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.settingsService.updateLevel(id, dto, user);
  }

  @Roles(Role.ADMIN)
  @Delete('consultation-levels/:id')
  deleteLevel(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.settingsService.deleteLevel(id, user);
  }

  @Get('courses')
  courses(@Query('includeInactive') includeInactive?: string) {
    return this.settingsService.listCourses(includeInactive !== 'false');
  }

  @Roles(Role.ADMIN)
  @Post('courses')
  createCourse(@Body() dto: CreateCourseCatalogDto, @CurrentUser() user: AuthUser) {
    return this.settingsService.createCourse(dto, user);
  }

  @Roles(Role.ADMIN)
  @Patch('courses/:id')
  updateCourse(
    @Param('id') id: string,
    @Body() dto: UpdateCourseCatalogDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.settingsService.updateCourse(id, dto, user);
  }

  @Roles(Role.ADMIN)
  @Delete('courses/:id')
  deleteCourse(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.settingsService.deleteCourse(id, user);
  }

  @Roles(Role.ADMIN)
  @Patch(':key')
  update(@Param('key') key: string, @Body() dto: UpdateSettingDto, @CurrentUser() user: AuthUser) {
    return this.settingsService.set(key, dto.value, user);
  }
}
