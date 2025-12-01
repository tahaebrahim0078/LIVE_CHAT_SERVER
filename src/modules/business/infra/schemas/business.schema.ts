import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

export type BusinessDocument = Business & Document;

@Schema({ timestamps: true })
export class Business {
  @Prop({ required: true })
  name: string;

  @Prop({ required: true, unique: true })
  publicKey: string;

  @Prop()
  website?: string;

  @Prop({ type: Object })
  widgetConfig?: Record<string, any>;
}

export const BusinessSchema = SchemaFactory.createForClass(Business);

// Indexes
// publicKey index is automatically created by unique: true
BusinessSchema.index({ createdAt: -1 });
