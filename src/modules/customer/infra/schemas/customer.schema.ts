import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

export type CustomerDocument = Customer & Document;

@Schema({ timestamps: true })
export class Customer {
  @Prop({ type: Types.ObjectId, required: true, ref: 'Business' })
  businessId: Types.ObjectId;

  @Prop()
  externalId?: string;

  @Prop()
  name?: string;

  @Prop()
  email?: string;

  @Prop()
  phone?: string;

  @Prop()
  avatar?: string;

  @Prop({ type: Object })
  metadata?: Record<string, any>;

  @Prop({ required: true, default: Date.now })
  firstSeenAt: Date;

  @Prop({ required: true, default: Date.now })
  lastSeenAt: Date;
}

export const CustomerSchema = SchemaFactory.createForClass(Customer);

// Indexes
CustomerSchema.index({ businessId: 1, externalId: 1 }, { unique: true, sparse: true });
CustomerSchema.index({ businessId: 1 });
CustomerSchema.index({ createdAt: -1 });

