import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';
import { MessageSenderType } from '../../../../shared/types';

export type MessageDocument = Message & Document;

@Schema({ timestamps: true })
export class Message {
  @Prop({ type: Types.ObjectId, required: true, ref: 'Business' })
  businessId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, required: true, ref: 'Conversation' })
  conversationId: Types.ObjectId;

  @Prop({ type: Types.ObjectId })
  senderId?: Types.ObjectId;

  @Prop({ required: true, enum: MessageSenderType })
  senderType: MessageSenderType;

  @Prop({ required: true })
  body: string;

  @Prop({ type: [String], default: [] })
  attachments?: string[];

  @Prop({ required: true, default: Date.now })
  createdAt: Date;
}

export const MessageSchema = SchemaFactory.createForClass(Message);

// Indexes
MessageSchema.index({ businessId: 1 });
MessageSchema.index({ conversationId: 1 });
MessageSchema.index({ conversationId: 1, createdAt: 1 });
MessageSchema.index({ createdAt: -1 });
