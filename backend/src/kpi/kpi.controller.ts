import { Body, Controller, Delete, Get, Param, Patch, Post, Put, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { CurrentUser, Roles } from '../common/decorators';
import { AuthUser } from '../common/types';
import { KpiService } from './kpi.service';
import {
  CreateKpiPeriodDto,
  CreateKpiYearDto,
  QueryKpiPeriodDto,
  SetKpiTargetsDto,
  UpdateKpiPeriodDto,
  UpdateKpiYearDto,
} from './dto';

@ApiBearerAuth()
@ApiTags('KPI')
@Controller('kpi')
export class KpiController {
  constructor(private readonly kpiService: KpiService) {}

  @Get('years')
  listYears(@CurrentUser() user: AuthUser) {
    return this.kpiService.listYears(user);
  }

  @Roles(Role.ADMIN, Role.MANAGER)
  @Post('years')
  createYear(@Body() dto: CreateKpiYearDto, @CurrentUser() user: AuthUser) {
    return this.kpiService.createYear(dto, user);
  }

  @Roles(Role.ADMIN, Role.MANAGER)
  @Patch('years/:id')
  updateYear(@Param('id') id: string, @Body() dto: UpdateKpiYearDto, @CurrentUser() user: AuthUser) {
    return this.kpiService.updateYear(id, dto, user);
  }

  @Roles(Role.ADMIN, Role.MANAGER)
  @Delete('years/:id')
  deleteYear(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.kpiService.deleteYear(id, user);
  }

  @Get('periods')
  listPeriods(@CurrentUser() user: AuthUser, @Query() query: QueryKpiPeriodDto) {
    return this.kpiService.listPeriods(user, query);
  }

  @Get('periods/:id')
  getPeriod(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.kpiService.getPeriod(user, id);
  }

  @Roles(Role.ADMIN, Role.MANAGER)
  @Post('periods')
  createPeriod(@Body() dto: CreateKpiPeriodDto, @CurrentUser() user: AuthUser) {
    return this.kpiService.createPeriod(dto, user);
  }

  @Roles(Role.ADMIN, Role.MANAGER)
  @Patch('periods/:id')
  updatePeriod(
    @Param('id') id: string,
    @Body() dto: UpdateKpiPeriodDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.kpiService.updatePeriod(id, dto, user);
  }

  @Roles(Role.ADMIN, Role.MANAGER)
  @Delete('periods/:id')
  deletePeriod(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.kpiService.deletePeriod(id, user);
  }

  @Roles(Role.ADMIN, Role.MANAGER)
  @Post('periods/:id/close')
  closePeriod(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.kpiService.closePeriod(id, user);
  }

  @Roles(Role.ADMIN)
  @Post('periods/:id/unlock')
  unlockPeriod(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.kpiService.unlockPeriod(id, user);
  }

  @Get('periods/:id/targets')
  getTargets(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.kpiService.getTargets(user, id);
  }

  @Roles(Role.ADMIN, Role.MANAGER)
  @Put('periods/:id/targets')
  setTargets(
    @Param('id') id: string,
    @Body() dto: SetKpiTargetsDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.kpiService.setTargets(id, dto, user);
  }

  @Get('periods/:id/history')
  history(@Param('id') id: string) {
    return this.kpiService.history(id);
  }
}
