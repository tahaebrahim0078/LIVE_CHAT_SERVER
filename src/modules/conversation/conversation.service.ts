import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  Inject,
  forwardRef,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import {
  Conversation,
  ConversationDocument,
} from './infra/schemas/conversation.schema';
import { ConversationStatus, MessageSenderType } from '../../shared/types';
import { AssignmentService } from '../assignment/assignment.service';

@Injectable()
export class ConversationService {
  constructor(
    @InjectModel(Conversation.name)
    private conversationModel: Model<ConversationDocument>,
    @Inject(forwardRef(() => AssignmentService))
    private assignmentService: AssignmentService,
  ) {}

  async findOrCreateActiveConversation(
    businessId: Types.ObjectId,
    customerId: Types.ObjectId,
  ): Promise<ConversationDocument> {
    const existing = await this.conversationModel
      .findOne({
        businessId,
        customerId,
        status: { $ne: ConversationStatus.CLOSED },
      })
      .sort({ createdAt: -1 })
      .exec();

    if (existing) {
      // If customer returns and status is in_progress, switch to open and reassign
      if (existing.status === ConversationStatus.IN_PROGRESS) {
        existing.status = ConversationStatus.OPEN;
        existing.lastActivityAt = new Date();
        await existing.save();

        // Auto-reassign conversation when customer returns
        try {
          await this.assignmentService.reassignConversation(
            existing._id.toString(),
            businessId.toString(),
          );
        } catch (error) {
          // If reassignment fails (e.g., no agents available), continue
          // Conversation status is already updated to open
        }
      }
      return existing;
    }

    const now = new Date();
    const conversation = new this.conversationModel({
      businessId,
      customerId,
      status: ConversationStatus.OPEN,
      startedAt: now,
      lastActivityAt: now,
    });

    const saved = await conversation.save();
    return saved;
  }

  async create(
    businessId: string,
    customerId: string,
    ownerAgentId?: string,
  ): Promise<ConversationDocument> {
    const now = new Date();
    const conversation = new this.conversationModel({
      businessId: new Types.ObjectId(businessId),
      customerId: new Types.ObjectId(customerId),
      ownerAgentId: ownerAgentId ? new Types.ObjectId(ownerAgentId) : undefined,
      status: ConversationStatus.OPEN,
      startedAt: now,
      lastActivityAt: now,
    });

    return conversation.save();
  }

  async findById(conversationId: string): Promise<ConversationDocument | null> {
    return this.conversationModel.findById(conversationId).exec();
  }

  async findConversations(
    businessId: string,
    status?: ConversationStatus,
    limit: number = 20,
    page: number = 1,
  ): Promise<{ conversations: ConversationDocument[]; total: number }> {
    const query: any = {
      businessId: new Types.ObjectId(businessId),
    };

    if (status) {
      query.status = status;
    }

    const skip = (page - 1) * limit;

    const [conversations, total] = await Promise.all([
      this.conversationModel
        .find(query)
        .sort({ lastActivityAt: -1 })
        .skip(skip)
        .limit(limit)
        .exec(),
      this.conversationModel.countDocuments(query).exec(),
    ]);

    return { conversations, total };
  }

  async markInProgress(
    conversationId: string,
    agentId: string,
  ): Promise<ConversationDocument> {
    const conversation = await this.conversationModel
      .findByIdAndUpdate(
        conversationId,
        {
          $set: {
            status: ConversationStatus.IN_PROGRESS,
            lastAssignedAgentId: new Types.ObjectId(agentId),
            lastActivityAt: new Date(),
          },
        },
        { new: true },
      )
      .exec();

    if (!conversation) {
      throw new NotFoundException('Conversation not found');
    }

    return conversation;
  }

  async markOpen(conversationId: string): Promise<ConversationDocument> {
    const conversation = await this.conversationModel
      .findByIdAndUpdate(
        conversationId,
        {
          $set: {
            status: ConversationStatus.OPEN,
            lastActivityAt: new Date(),
          },
        },
        { new: true },
      )
      .exec();

    if (!conversation) {
      throw new NotFoundException('Conversation not found');
    }

    return conversation;
  }

  async markClosed(
    conversationId: string,
    agentId: string,
  ): Promise<ConversationDocument> {
    const conversation = await this.conversationModel
      .findByIdAndUpdate(
        conversationId,
        {
          $set: {
            status: ConversationStatus.CLOSED,
            lastAssignedAgentId: new Types.ObjectId(agentId),
            closedAt: new Date(),
            lastActivityAt: new Date(),
          },
        },
        { new: true },
      )
      .exec();

    if (!conversation) {
      throw new NotFoundException('Conversation not found');
    }

    // Auto-unassign conversation when closed
    try {
      await this.assignmentService.unassignConversation(
        conversationId,
        conversation.businessId.toString(),
        agentId,
      );
    } catch (error) {
      // If unassignment fails, continue - conversation is already closed
      // This is a non-critical operation
    }

    return conversation;
  }

  async getBusinessId(conversationId: string): Promise<string | null> {
    const conversation = await this.conversationModel
      .findById(conversationId)
      .select('businessId')
      .exec();
    return conversation?.businessId?.toString() || null;
  }

  async updateLastActivity(conversationId: string): Promise<void> {
    await this.conversationModel
      .updateOne(
        { _id: conversationId },
        { $set: { lastActivityAt: new Date() } },
      )
      .exec();
  }

  async ensureConversationBelongsToBusiness(
    conversationId: string,
    businessId: string,
  ): Promise<ConversationDocument> {
    const conversation = await this.conversationModel
      .findOne({
        _id: new Types.ObjectId(conversationId),
        businessId: new Types.ObjectId(businessId),
      })
      .exec();

    if (!conversation) {
      throw new ForbiddenException(
        'Conversation does not belong to this business',
      );
    }

    return conversation;
  }

  async updateTimestamps(
    conversationId: string,
    senderType: MessageSenderType,
  ): Promise<void> {
    const conversation = await this.conversationModel.findById(conversationId);
    if (!conversation) {
      return;
    }

    const now = new Date();
    const updates: any = {
      lastActivityAt: now,
    };

    if (!conversation.startedAt) {
      updates.startedAt = now;
    }

    if (senderType === MessageSenderType.AGENT) {
      if (conversation.status === ConversationStatus.OPEN) {
        updates.status = ConversationStatus.IN_PROGRESS;
      }
    }

    if (senderType === MessageSenderType.CUSTOMER) {
      // If customer returns and status is in_progress, switch to open
      if (conversation.status === ConversationStatus.IN_PROGRESS) {
        updates.status = ConversationStatus.OPEN;
      }
    }

    await this.conversationModel
      .updateOne({ _id: conversationId }, { $set: updates })
      .exec();
  }

  async updateAssignment(
    conversationId: string,
    agentId: string,
  ): Promise<ConversationDocument> {
    const conversation = await this.conversationModel
      .findByIdAndUpdate(
        conversationId,
        {
          $set: {
            ownerAgentId: new Types.ObjectId(agentId),
            lastAssignedAgentId: new Types.ObjectId(agentId),
            lastActivityAt: new Date(),
          },
        },
        { new: true },
      )
      .exec();

    if (!conversation) {
      throw new NotFoundException('Conversation not found');
    }

    return conversation;
  }
}
