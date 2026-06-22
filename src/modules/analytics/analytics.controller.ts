import { Controller, Get, Query } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { AnalyticsService } from './analytics.service';
import { AnalyticsQueryDto } from './dto/analytics-query.dto';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { JwtPayload } from '../../common/decorators/current-user.decorator';

@ApiTags('Analytics')
@ApiBearerAuth('access-token')
@Controller('analytics')
export class AnalyticsController {
  constructor(private readonly analyticsService: AnalyticsService) {}

  // ── Summary KPI Block ──────────────────────────────────────────────────

  @Get('summary')
  @ApiOperation({ summary: 'Get high-level KPI summary block' })
  async getSummary(
    @CurrentUser() user: JwtPayload,
    @Query() query: AnalyticsQueryDto,
  ) {
    return this.analyticsService.getSummary(user.workspaceId, query.range ?? '30d');
  }

  // ── Lead Velocity ──────────────────────────────────────────────────────

  @Get('leads-velocity')
  @ApiOperation({ summary: 'Get lead creation time series for chart' })
  async getLeadsVelocity(
    @CurrentUser() user: JwtPayload,
    @Query() query: AnalyticsQueryDto,
  ) {
    return this.analyticsService.getLeadsVelocity(user.workspaceId, query.range ?? '30d');
  }

  // ── Pipeline Value ─────────────────────────────────────────────────────

  @Get('pipeline-value')
  @ApiOperation({ summary: 'Get pipeline value broken down by stage' })
  async getPipelineValue(@CurrentUser() user: JwtPayload) {
    return this.analyticsService.getPipelineValue(user.workspaceId);
  }

  // ── Agent Efficiency ───────────────────────────────────────────────────

  @Get('agent-efficiency')
  @ApiOperation({ summary: 'Get per-agent performance table' })
  async getAgentEfficiency(@CurrentUser() user: JwtPayload) {
    return this.analyticsService.getAgentEfficiency(user.workspaceId);
  }

  // ── Channel Health ─────────────────────────────────────────────────────

  @Get('channel-health')
  @ApiOperation({ summary: 'Get lead source distribution across channels' })
  async getChannelHealth(@CurrentUser() user: JwtPayload) {
    return this.analyticsService.getChannelHealth(user.workspaceId);
  }
}