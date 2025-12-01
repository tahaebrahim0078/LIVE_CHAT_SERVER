import {
  Controller,
  Post,
  Get,
  Body,
  Param,
  Request,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth, ApiParam } from '@nestjs/swagger';
import { NotesService } from './notes.service';
import { CreateNoteDto } from './dto/create-note.dto';
import { Agent } from '../auth/decorators/agent.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { TenantGuard } from '../user/guards/tenant.guard';
import { ConversationService } from '../conversation/conversation.service';

@ApiTags('Notes')
@Controller('conversations')
export class NotesController {
  constructor(
    private notesService: NotesService,
    private conversationService: ConversationService,
  ) {}

  @Agent()
  @UseGuards(JwtAuthGuard, TenantGuard)
  @Post(':id/notes')
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Create a note for a conversation (Agent/Admin only)' })
  @ApiParam({ name: 'id', description: 'Conversation ID' })
  @ApiResponse({ status: 201, description: 'Note created successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden - Tenant isolation violation' })
  @ApiResponse({ status: 404, description: 'Conversation not found' })
  async createNote(
    @Param('id') conversationId: string,
    @Body() dto: CreateNoteDto,
    @Request() req,
  ) {
    const businessId = req.user.businessId;
    await this.conversationService.ensureConversationBelongsToBusiness(
      conversationId,
      businessId,
    );

    const note = await this.notesService.create(
      conversationId,
      req.user.userId,
      dto.body,
    );

    return note;
  }

  @Agent()
  @UseGuards(JwtAuthGuard, TenantGuard)
  @Get(':id/notes')
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Get all notes for a conversation (Agent/Admin only)' })
  @ApiParam({ name: 'id', description: 'Conversation ID' })
  @ApiResponse({ status: 200, description: 'List of notes' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden - Tenant isolation violation' })
  @ApiResponse({ status: 404, description: 'Conversation not found' })
  async getNotes(@Param('id') conversationId: string, @Request() req) {
    const businessId = req.user.businessId;
    await this.conversationService.ensureConversationBelongsToBusiness(
      conversationId,
      businessId,
    );

    const notes = await this.notesService.findByConversation(conversationId);
    return notes;
  }
}

