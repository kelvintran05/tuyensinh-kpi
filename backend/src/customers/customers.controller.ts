import { Body, Controller, Delete, Get, Param, Patch, Post, Put, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { CurrentUser, Roles } from '../common/decorators';
import { AuthUser } from '../common/types';
import {
  CreateKpiEntryDto,
  CreateCustomerDto,
  DuplicateCheckDto,
  QueryKpiEntriesDto,
  QueryMonthlyKpiTargetDto,
  QueryCustomerDto,
  SetMonthlyKpiTargetDto,
  TransferCustomerDto,
  UpdateKpiEntryDto,
  UpdateCustomerDto,
} from './dto';
import { CustomersService } from './customers.service';

@ApiBearerAuth()
@ApiTags('Customers')
@Controller('customers')
export class CustomersController {
  constructor(private readonly customersService: CustomersService) {}

  @Get('source-summary')
  sourceSummary(@CurrentUser() user: AuthUser, @Query() query: QueryCustomerDto) {
    return this.customersService.sourceSummary(user, query);
  }

  @Get('kpi-entries')
  kpiEntries(@CurrentUser() user: AuthUser, @Query() query: QueryKpiEntriesDto) {
    return this.customersService.kpiEntries(user, query);
  }

  @Post('kpi-entries')
  createKpiEntry(@Body() dto: CreateKpiEntryDto, @CurrentUser() user: AuthUser) {
    return this.customersService.createKpiEntry(dto, user);
  }

  @Patch('kpi-entries/:id')
  updateKpiEntry(
    @Param('id') id: string,
    @Body() dto: UpdateKpiEntryDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.customersService.updateKpiEntry(id, dto, user);
  }

  @Get('kpi-entries/monthly-target')
  monthlyKpiTarget(@Query() query: QueryMonthlyKpiTargetDto) {
    return this.customersService.monthlyKpiTarget(query);
  }

  @Roles(Role.ADMIN, Role.MANAGER)
  @Put('kpi-entries/monthly-target')
  setMonthlyKpiTarget(
    @Body() dto: SetMonthlyKpiTargetDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.customersService.setMonthlyKpiTarget(dto, user);
  }

  @Get()
  list(@CurrentUser() user: AuthUser, @Query() query: QueryCustomerDto) {
    return this.customersService.list(user, query);
  }

  @Get('check-duplicate')
  checkDuplicate(@Query() query: DuplicateCheckDto) {
    return this.customersService.checkDuplicate(query);
  }

  @Get(':id')
  findOne(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.customersService.findOne(user, id);
  }

  @Post()
  create(@Body() dto: CreateCustomerDto, @CurrentUser() user: AuthUser) {
    return this.customersService.create(dto, user);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdateCustomerDto, @CurrentUser() user: AuthUser) {
    return this.customersService.update(id, dto, user);
  }

  @Roles(Role.ADMIN, Role.MANAGER)
  @Post(':id/transfer')
  transfer(
    @Param('id') id: string,
    @Body() dto: TransferCustomerDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.customersService.transfer(id, dto, user);
  }

  @Roles(Role.ADMIN)
  @Delete(':id')
  remove(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.customersService.remove(id, user);
  }
}
