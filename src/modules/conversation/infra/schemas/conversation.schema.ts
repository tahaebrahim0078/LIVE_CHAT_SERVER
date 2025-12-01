import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';
import { ConversationStatus } from '../../../../shared/types';

export type ConversationDocument = Conversation & Document;

@Schema({ timestamps: true })
export class Conversation {
  @Prop({ type: Types.ObjectId, required: true, ref: 'Business' })
  businessId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, required: true, ref: 'Customer' })
  customerId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'User' })
  ownerAgentId?: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'User' })
  lastAssignedAgentId?: Types.ObjectId;

  @Prop({
    required: true,
    enum: ConversationStatus,
    default: ConversationStatus.OPEN,
  })
  status: ConversationStatus;

  @Prop({ required: true, default: Date.now })
  startedAt: Date;

  @Prop({ required: true, default: Date.now })
  lastActivityAt: Date;

  @Prop()
  closedAt?: Date;

  @Prop({ type: [String], default: [] })
  tags?: string[];

  @Prop({ type: Object })
  metadata?: Record<string, any>;
}

export const ConversationSchema = SchemaFactory.createForClass(Conversation);

// Indexes
ConversationSchema.index({ businessId: 1 });
ConversationSchema.index({ customerId: 1 });
ConversationSchema.index({ ownerAgentId: 1 });
ConversationSchema.index({ lastAssignedAgentId: 1 });
ConversationSchema.index({ businessId: 1, status: 1 });
ConversationSchema.index({ businessId: 1, customerId: 1, status: 1 });
ConversationSchema.index({ lastActivityAt: -1 });
ConversationSchema.index({ createdAt: -1 });
