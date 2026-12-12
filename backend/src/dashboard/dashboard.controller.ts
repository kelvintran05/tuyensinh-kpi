import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators';
import { AuthUser } from '../common/types';
import { AnalyticsService } from '../analytics/analytics.service';
import { AnalyticsQueryDto, DetailsQueryDto } from '../analytics/dto';

@ApiBearerAuth()
@ApiTags('Dashboard')
@Controller('dashboard')
export class DashboardController {
  constructor(private readonly analytics: AnalyticsService) {}

  @Get('summary')
  summary(@CurrentUser() user: AuthUser, @Query() query: AnalyticsQueryDto) {
    return this.analytics.summary(query, user);
  }

  @Get('details')
  details(@CurrentUser() user: AuthUser, @Query() query: DetailsQueryDto) {
    return this.analytics.details(query, user);
  }
}
