import { Injectable, Inject, forwardRef } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Message, MessageDocument } from './infra/schemas/message.schema';
import { MessageSenderType } from '../../shared/types';
import { ConversationService } from '../conversation/conversation.service';

interface CreateMessageParams {
  businessId: string;
  conversationId: string;
  senderId: string;
  senderType: MessageSenderType;
  body: string;
  attachments?: string[];
}

@Injectable()
export class MessageService {
  constructor(
    @InjectModel(Message.name) private messageModel: Model<MessageDocument>,
    @Inject(forwardRef(() => ConversationService))
    private conversationService: ConversationService,
  ) {}

  async createMessage(params: CreateMessageParams): Promise<MessageDocument> {
    const message = new this.messageModel({
      businessId: new Types.ObjectId(params.businessId),
      conversationId: new Types.ObjectId(params.conversationId),
      senderId: new Types.ObjectId(params.senderId),
      senderType: params.senderType,
      body: params.body,
      attachments: params.attachments || [],
      createdAt: new Date(),
    });

    const saved = await message.save();

    // Update conversation lastActivityAt
    await this.conversationService.updateLastActivity(params.conversationId);

    // Update conversation timestamps and status
    await this.conversationService.updateTimestamps(
      params.conversationId,
      params.senderType,
    );

    return saved;
  }

  async findMessagesByConversation(
    conversationId: string,
    limit: number = 50,
    page: number = 1,
  ): Promise<{ messages: MessageDocument[]; total: number }> {
    const skip = (page - 1) * limit;

    const [messages, total] = await Promise.all([
      this.messageModel
        .find({ conversationId: new Types.ObjectId(conversationId) })
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .exec(),
      this.messageModel
        .countDocuments({ conversationId: new Types.ObjectId(conversationId) })
        .exec(),
    ]);

    return { messages: messages.reverse(), total };
  }
}
