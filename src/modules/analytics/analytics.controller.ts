import { Controller, Get, Request, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { AnalyticsService } from './analytics.service';
import { Agent } from '../auth/decorators/agent.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { TenantGuard } from '../user/guards/tenant.guard';

@ApiTags('Analytics')
@Controller('analytics')
export class AnalyticsController {
  constructor(private analyticsService: AnalyticsService) {}

  @Agent()
  @UseGuards(JwtAuthGuard, TenantGuard)
  @Get('summary')
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Get analytics summary for business' })
  @ApiResponse({
    status: 200,
    description: 'Analytics summary',
    schema: {
      type: 'object',
      properties: {
        totalConversations: { type: 'number', example: 100 },
        activeConversations: { type: 'number', example: 25 },
        avgFirstResponseTime: { type: 'number', example: 2.5 },
        avgHandleTime: { type: 'number', example: 15.3 },
        statusCounts: {
          type: 'object',
          properties: {
            open: { type: 'number', example: 10 },
            in_progress: { type: 'number', example: 15 },
            closed: { type: 'number', example: 75 },
          },
        },
      },
    },
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden - Tenant isolation violation' })
  async getSummary(@Request() req) {
    const businessId = req.user.businessId;
    return this.analyticsService.getSummary(businessId);
  }

  @Agent()
  @UseGuards(JwtAuthGuard, TenantGuard)
  @Get('agents')
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Get agent-specific analytics' })
  @ApiResponse({
    status: 200,
    description: 'List of agent analytics',
    schema: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          agentId: { type: 'string' },
          agentName: { type: 'string' },
          totalConversations: { type: 'number' },
          activeConversations: { type: 'number' },
          avgFirstResponseTime: { type: 'number' },
          avgHandleTime: { type: 'number' },
          conversationsPerAgent: { type: 'number' },
        },
      },
    },
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden - Tenant isolation violation' })
  async getAgents(@Request() req) {
    const businessId = req.user.businessId;
    return this.analyticsService.getAgents(businessId);
  }
}
