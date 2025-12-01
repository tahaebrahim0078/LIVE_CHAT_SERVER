import { Injectable, ConflictException, NotFoundException, ForbiddenException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import * as bcrypt from 'bcrypt';
import { User, UserDocument } from './infra/schemas/user.schema';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { UserRole } from '../../shared/types';

@Injectable()
export class UserService {
  constructor(
    @InjectModel(User.name) private userModel: Model<UserDocument>,
  ) {}

  async create(businessId: string, dto: CreateUserDto): Promise<UserDocument> {
    // Check if email already exists
    const existingUser = await this.userModel.findOne({ email: dto.email }).exec();
    if (existingUser) {
      throw new ConflictException('User with this email already exists');
    }

    const passwordHash = await bcrypt.hash(dto.password, 10);

    const user = new this.userModel({
      businessId: new Types.ObjectId(businessId),
      name: dto.name,
      email: dto.email,
      passwordHash,
      role: dto.role,
      phone: dto.phone,
      avatar: dto.avatar,
      skills: dto.skills || [],
      isOnline: false,
    });

    return user.save();
  }

  async findAgentsByBusiness(businessId: string): Promise<UserDocument[]> {
    return this.userModel
      .find({
        businessId: new Types.ObjectId(businessId),
        role: UserRole.AGENT,
      })
      .select('-passwordHash')
      .exec();
  }

  async findAdminsByBusiness(businessId: string): Promise<UserDocument[]> {
    return this.userModel
      .find({
        businessId: new Types.ObjectId(businessId),
        role: { $in: [UserRole.ADMIN, UserRole.OWNER] },
      })
      .select('-passwordHash')
      .exec();
  }

  async findById(id: string): Promise<UserDocument | null> {
    return this.userModel.findById(id).select('-passwordHash').exec();
  }

  async findByEmail(email: string): Promise<UserDocument | null> {
    return this.userModel.findOne({ email }).exec();
  }

  async ensureUserBelongsToBusiness(userId: string, businessId: string): Promise<UserDocument> {
    const user = await this.userModel.findOne({
      _id: new Types.ObjectId(userId),
      businessId: new Types.ObjectId(businessId),
    }).select('-passwordHash').exec();

    if (!user) {
      throw new NotFoundException('User not found or does not belong to this business');
    }

    return user;
  }

  async updateUser(userId: string, businessId: string, dto: UpdateUserDto): Promise<UserDocument> {
    const user = await this.ensureUserBelongsToBusiness(userId, businessId);

    const updateData: any = {};
    if (dto.name !== undefined) updateData.name = dto.name;
    if (dto.email !== undefined) {
      // Check if new email already exists (excluding current user)
      const existingUser = await this.userModel.findOne({
        email: dto.email,
        _id: { $ne: new Types.ObjectId(userId) },
      }).exec();
      if (existingUser) {
        throw new ConflictException('Email already in use');
      }
      updateData.email = dto.email;
    }
    if (dto.password !== undefined) {
      updateData.passwordHash = await bcrypt.hash(dto.password, 10);
    }
    if (dto.phone !== undefined) updateData.phone = dto.phone;
    if (dto.avatar !== undefined) updateData.avatar = dto.avatar;
    if (dto.skills !== undefined) updateData.skills = dto.skills;
    if (dto.isOnline !== undefined) updateData.isOnline = dto.isOnline;

    const updated = await this.userModel
      .findByIdAndUpdate(userId, { $set: updateData }, { new: true })
      .select('-passwordHash')
      .exec();

    if (!updated) {
      throw new NotFoundException('User not found');
    }

    return updated;
  }

  async deleteUser(userId: string, businessId: string, requesterRole: UserRole): Promise<void> {
    const user = await this.ensureUserBelongsToBusiness(userId, businessId);

    // Prevent deleting owner
    if (user.role === UserRole.OWNER) {
      throw new ForbiddenException('Cannot delete owner user');
    }

    // Only owner can delete admins
    if (user.role === UserRole.ADMIN && requesterRole !== UserRole.OWNER) {
      throw new ForbiddenException('Only owner can delete admin users');
    }

    await this.userModel.findByIdAndDelete(userId).exec();
  }
}

