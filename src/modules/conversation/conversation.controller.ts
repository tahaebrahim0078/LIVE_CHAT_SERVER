import {
  Controller,
  Post,
  Get,
  Patch,
  Body,
  Param,
  Query,
  Request,
  UseGuards,
  Inject,
  forwardRef,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth, ApiParam, ApiQuery } from '@nestjs/swagger';
import { ConversationService } from './conversation.service';
import { AssignmentService } from '../assignment/assignment.service';
import { CreateConversationDto } from './dto/create-conversation.dto';
import { Agent } from '../auth/decorators/agent.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { TenantGuard } from '../user/guards/tenant.guard';
import { ConversationStatus } from '../../shared/types';

@ApiTags('Conversations')
@Controller('conversations')
export class ConversationController {
  constructor(
    private conversationService: ConversationService,
    @Inject(forwardRef(() => AssignmentService))
    private assignmentService: AssignmentService,
  ) {}

  @Agent()
  @Post()
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Create a new conversation (auto-assigns to available agent)' })
  @ApiResponse({ status: 201, description: 'Conversation created successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden - Agent role required' })
  async create(@Body() dto: CreateConversationDto, @Request() req) {
    const businessId = req.user.businessId;
    const ownerAgentId = dto.ownerAgentId || req.user.userId;
    const conversation = await this.conversationService.create(
      businessId,
      dto.customerId,
      ownerAgentId,
    );

    // Auto-assign conversation to available agent
    try {
      await this.assignmentService.assignConversation(
        conversation._id.toString(),
        businessId,
      );
    } catch (error) {
      // If no agents available, conversation remains unassigned
      // This is acceptable - assignment can happen later
    }

    return conversation;
  }

  @Agent()
  @UseGuards(JwtAuthGuard, TenantGuard)
  @Get()
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Get paginated list of conversations' })
  @ApiQuery({ name: 'status', required: false, enum: ConversationStatus, description: 'Filter by status' })
  @ApiQuery({ name: 'limit', required: false, type: Number, description: 'Items per page (default: 20)' })
  @ApiQuery({ name: 'page', required: false, type: Number, description: 'Page number (default: 1)' })
  @ApiResponse({ status: 200, description: 'List of conversations with pagination' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden - Tenant isolation violation' })
  async getConversations(
    @Query('status') status?: ConversationStatus,
    @Query('limit') limit?: string,
    @Query('page') page?: string,
    @Request() req?,
  ) {
    const businessId = req.user.businessId;
    const limitNum = limit ? parseInt(limit, 10) : 20;
    const pageNum = page ? parseInt(page, 10) : 1;

    const result = await this.conversationService.findConversations(
      businessId,
      status,
      limitNum,
      pageNum,
    );

    return {
      conversations: result.conversations,
      total: result.total,
      page: pageNum,
      limit: limitNum,
    };
  }

  @Agent()
  @UseGuards(JwtAuthGuard, TenantGuard)
  @Get(':id')
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Get a conversation by ID' })
  @ApiParam({ name: 'id', description: 'Conversation ID' })
  @ApiResponse({ status: 200, description: 'Conversation details' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden - Tenant isolation violation' })
  @ApiResponse({ status: 404, description: 'Conversation not found' })
  async getConversation(@Param('id') id: string, @Request() req) {
    const businessId = req.user.businessId;
    const conversation =
      await this.conversationService.ensureConversationBelongsToBusiness(
        id,
        businessId,
      );
    return conversation;
  }

  @Agent()
  @UseGuards(JwtAuthGuard, TenantGuard)
  @Patch(':id/in-progress')
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Mark conversation as in progress' })
  @ApiParam({ name: 'id', description: 'Conversation ID' })
  @ApiResponse({ status: 200, description: 'Conversation marked as in progress' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden - Tenant isolation violation' })
  @ApiResponse({ status: 404, description: 'Conversation not found' })
  async markInProgress(@Param('id') id: string, @Request() req) {
    const businessId = req.user.businessId;
    // Ensure conversation belongs to business (TenantGuard also checks this)
    await this.conversationService.ensureConversationBelongsToBusiness(
      id,
      businessId,
    );

    const conversation = await this.conversationService.markInProgress(
      id,
      req.user.userId,
    );

    return conversation;
  }

  @Agent()
  @UseGuards(JwtAuthGuard, TenantGuard)
  @Patch(':id/close')
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Close a conversation (auto-unassigns agent)' })
  @ApiParam({ name: 'id', description: 'Conversation ID' })
  @ApiResponse({ status: 200, description: 'Conversation closed successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden - Tenant isolation violation' })
  @ApiResponse({ status: 404, description: 'Conversation not found' })
  async markClosed(@Param('id') id: string, @Request() req) {
    const businessId = req.user.businessId;
    // Ensure conversation belongs to business (TenantGuard also checks this)
    await this.conversationService.ensureConversationBelongsToBusiness(
      id,
      businessId,
    );

    const conversation = await this.conversationService.markClosed(
      id,
      req.user.userId,
    );

    return conversation;
  }
}
