import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';
import { UserRole } from '../../../../shared/types';

export type UserDocument = User & Document;

@Schema({ timestamps: true })
export class User {
  @Prop({ type: Types.ObjectId, required: true, ref: 'Business' })
  businessId: Types.ObjectId;

  @Prop({ required: true })
  name: string;

  @Prop({ required: true, unique: true })
  email: string;

  @Prop()
  phone?: string;

  @Prop()
  avatar?: string;

  @Prop({ required: true, enum: UserRole })
  role: UserRole;

  @Prop({ required: true })
  passwordHash: string;

  @Prop({ default: false })
  isOnline?: boolean;

  @Prop({ type: [String], default: [] })
  skills?: string[];
}

export const UserSchema = SchemaFactory.createForClass(User);

// Indexes
UserSchema.index({ businessId: 1 });
// email index is automatically created by unique: true
UserSchema.index({ businessId: 1, role: 1 });
UserSchema.index({ createdAt: -1 });

