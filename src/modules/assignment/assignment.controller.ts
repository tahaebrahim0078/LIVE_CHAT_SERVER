import { Controller, Post, Param, Request, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth, ApiParam } from '@nestjs/swagger';
import { AssignmentService } from './assignment.service';
import { Agent } from '../auth/decorators/agent.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { TenantGuard } from '../user/guards/tenant.guard';
import { ConversationService } from '../conversation/conversation.service';

@ApiTags('Assignment')
@Controller('assignments')
export class AssignmentController {
  constructor(
    private assignmentService: AssignmentService,
    private conversationService: ConversationService,
  ) {}

  @Agent()
  @UseGuards(JwtAuthGuard, TenantGuard)
  @Post('conversations/:id/assign')
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Manually assign a conversation to an available agent' })
  @ApiParam({ name: 'id', description: 'Conversation ID' })
  @ApiResponse({
    status: 200,
    description: 'Assignment result',
    schema: {
      type: 'object',
      properties: {
        success: { type: 'boolean', example: true },
        agentId: { type: 'string', example: '507f1f77bcf86cd799439012' },
        conversationId: { type: 'string', example: '507f1f77bcf86cd799439011' },
      },
    },
  })
  @ApiResponse({
    status: 200,
    description: 'No agents available',
    schema: {
      type: 'object',
      properties: {
        success: { type: 'boolean', example: false },
        message: { type: 'string', example: 'No online agents available' },
      },
    },
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden - Tenant isolation violation' })
  @ApiResponse({ status: 404, description: 'Conversation not found' })
  async assignConversation(@Param('id') conversationId: string, @Request() req) {
    const businessId = req.user.businessId;
    await this.conversationService.ensureConversationBelongsToBusiness(
      conversationId,
      businessId,
    );

    const assignedAgentId = await this.assignmentService.assignConversation(
      conversationId,
      businessId,
    );

    if (!assignedAgentId) {
      return { success: false, message: 'No online agents available' };
    }

    return {
      success: true,
      agentId: assignedAgentId,
      conversationId,
    };
  }
}

