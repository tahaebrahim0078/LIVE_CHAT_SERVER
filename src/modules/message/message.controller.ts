import {
  Controller,
  Post,
  Get,
  Body,
  Param,
  Query,
  Request,
  UseGuards,
  Inject,
  forwardRef,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiParam,
  ApiQuery,
  ApiBody,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { MessageService } from './message.service';
import { CreateMessageDto } from './dto/create-message.dto';
import { Agent } from '../auth/decorators/agent.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { TenantGuard } from '../user/guards/tenant.guard';
import { ConversationService } from '../conversation/conversation.service';
import { MessageSenderType } from '../../shared/types';
import {
  DashboardGateway,
  WidgetGateway,
} from '../../core/infra/websocket/events.gateway';
import { messageThrottlerConfig } from '../../core/config/throttler.config';

@ApiTags('Messages')
@Controller()
export class MessageController {
  constructor(
    private messageService: MessageService,
    private conversationService: ConversationService,
    @Inject(forwardRef(() => DashboardGateway))
    private dashboardGateway: DashboardGateway,
    @Inject(forwardRef(() => WidgetGateway))
    private widgetGateway: WidgetGateway,
  ) {}

  @Throttle(messageThrottlerConfig)
  @Agent()
  @UseGuards(JwtAuthGuard, TenantGuard)
  @Post('conversations/:id/messages')
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary: 'Send a message as an agent (rate limited: 50/min)',
  })
  @ApiParam({ name: 'id', description: 'Conversation ID' })
  @ApiResponse({ status: 201, description: 'Message sent successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({
    status: 403,
    description: 'Forbidden - Tenant isolation violation',
  })
  @ApiResponse({ status: 404, description: 'Conversation not found' })
  @ApiResponse({
    status: 429,
    description: 'Too many requests - Rate limit exceeded',
  })
  async createAgentMessage(
    @Param('id') conversationId: string,
    @Body() dto: CreateMessageDto,
    @Request() req,
  ) {
    const businessId = req.user.businessId;
    await this.conversationService.ensureConversationBelongsToBusiness(
      conversationId,
      businessId,
    );

    const message = await this.messageService.createMessage({
      businessId,
      conversationId,
      senderId: req.user.userId,
      senderType: MessageSenderType.AGENT,
      body: dto.body,
      attachments: dto.attachments,
    });

    // Emit WebSocket event to both namespaces
    this.dashboardGateway.emitConversationMessage(conversationId, message);
    this.widgetGateway.emitConversationMessage(conversationId, message);

    return message;
  }

  @Throttle(messageThrottlerConfig)
  @Post('widget/conversations/:id/messages')
  @ApiOperation({
    summary: 'Send a message as a customer via widget (rate limited: 50/min)',
  })
  @ApiParam({ name: 'id', description: 'Conversation ID' })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        body: { type: 'string', example: 'Hello, I need help' },
        attachments: { type: 'array', items: { type: 'string' }, example: [] },
        customerId: { type: 'string', example: '507f1f77bcf86cd799439011' },
      },
      required: ['body', 'customerId'],
    },
  })
  @ApiResponse({ status: 201, description: 'Message sent successfully' })
  @ApiResponse({
    status: 400,
    description: 'Bad request - Customer ID required',
  })
  @ApiResponse({ status: 404, description: 'Conversation not found' })
  @ApiResponse({
    status: 429,
    description: 'Too many requests - Rate limit exceeded',
  })
  async createCustomerMessage(
    @Param('id') conversationId: string,
    @Body() dto: CreateMessageDto,
    @Request() req,
  ) {
    // For widget, we need to get businessId from conversation
    const conversation =
      await this.conversationService.findById(conversationId);
    if (!conversation) {
      throw new NotFoundException('Conversation not found');
    }

    const businessId = conversation.businessId.toString();
    const customerId = req['customer']?._id?.toString() || req.body?.customerId;

    if (!customerId) {
      throw new BadRequestException('Customer ID is required');
    }

    const message = await this.messageService.createMessage({
      businessId,
      conversationId,
      senderId: customerId,
      senderType: MessageSenderType.CUSTOMER,
      body: dto.body,
      attachments: dto.attachments,
    });

    // Emit WebSocket event to both namespaces
    this.dashboardGateway.emitConversationMessage(conversationId, message);
    this.widgetGateway.emitConversationMessage(conversationId, message);

    return message;
  }

  @Agent()
  @UseGuards(JwtAuthGuard, TenantGuard)
  @Get('conversations/:id/messages')
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Get paginated messages for a conversation' })
  @ApiParam({ name: 'id', description: 'Conversation ID' })
  @ApiQuery({
    name: 'limit',
    required: false,
    type: Number,
    description: 'Items per page (default: 50)',
  })
  @ApiQuery({
    name: 'page',
    required: false,
    type: Number,
    description: 'Page number (default: 1)',
  })
  @ApiResponse({ status: 200, description: 'List of messages with pagination' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({
    status: 403,
    description: 'Forbidden - Tenant isolation violation',
  })
  @ApiResponse({ status: 404, description: 'Conversation not found' })
  async getMessages(
    @Param('id') conversationId: string,
    @Query('limit') limit?: string,
    @Query('page') page?: string,
    @Request() req?,
  ) {
    const businessId = req.user.businessId;
    await this.conversationService.ensureConversationBelongsToBusiness(
      conversationId,
      businessId,
    );

    const limitNum = limit ? parseInt(limit, 10) : 50;
    const pageNum = page ? parseInt(page, 10) : 1;

    const result = await this.messageService.findMessagesByConversation(
      conversationId,
      limitNum,
      pageNum,
    );

    return {
      messages: result.messages,
      total: result.total,
      page: pageNum,
      limit: limitNum,
    };
  }
}
