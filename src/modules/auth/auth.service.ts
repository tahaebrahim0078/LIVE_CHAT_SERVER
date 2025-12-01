import { Injectable, UnauthorizedException, ConflictException, Inject, forwardRef } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import * as bcrypt from 'bcrypt';
import { v4 as uuidv4 } from 'uuid';
import { User, UserDocument } from '../user/infra/schemas/user.schema';
import { Business, BusinessDocument } from '../business/infra/schemas/business.schema';
import { JwtPayload } from './strategies/jwt.strategy';
import { SetupOwnerDto } from './dto/setup-owner.dto';
import { UserRole } from '../../shared/types';

@Injectable()
export class AuthService {
  constructor(
    @InjectModel(User.name) private userModel: Model<UserDocument>,
    @InjectModel(Business.name) private businessModel: Model<BusinessDocument>,
    private jwtService: JwtService,
  ) {}

  async validateUser(email: string, password: string): Promise<any> {
    const user = await this.userModel.findOne({ email }).exec();
    if (!user) {
      return null;
    }

    const isPasswordValid = await bcrypt.compare(password, user.passwordHash);
    if (!isPasswordValid) {
      return null;
    }

    const { passwordHash, ...result } = user.toObject();
    return result;
  }

  async login(user: any) {
    const payload: JwtPayload = {
      sub: user._id.toString(),
      email: user.email,
      role: user.role,
      businessId: user.businessId.toString(),
    };
    return {
      access_token: this.jwtService.sign(payload),
    };
  }

  async setupOwner(dto: SetupOwnerDto) {
    // Check if email already exists
    const existingUser = await this.userModel.findOne({ email: dto.ownerEmail }).exec();
    if (existingUser) {
      throw new ConflictException('User with this email already exists');
    }

    // Generate unique public key for business
    const publicKey = `pub_${uuidv4().replace(/-/g, '')}`;

    // Check if public key already exists (very unlikely, but check anyway)
    const existingBusiness = await this.businessModel.findOne({ publicKey }).exec();
    if (existingBusiness) {
      throw new ConflictException('Business public key conflict, please try again');
    }

    // Create business
    const business = new this.businessModel({
      name: dto.businessName,
      publicKey,
      website: dto.businessWebsite,
    });
    const savedBusiness = await business.save();

    // Create owner user
    const passwordHash = await bcrypt.hash(dto.ownerPassword, 10);
    const owner = new this.userModel({
      businessId: savedBusiness._id,
      name: dto.ownerName,
      email: dto.ownerEmail,
      passwordHash,
      role: UserRole.OWNER,
      isOnline: false,
    });
    const savedOwner = await owner.save();

    // Generate JWT token
    const payload: JwtPayload = {
      sub: savedOwner._id.toString(),
      email: savedOwner.email,
      role: savedOwner.role,
      businessId: savedBusiness._id.toString(),
    };
    const access_token = this.jwtService.sign(payload);

    return {
      business: {
        id: savedBusiness._id.toString(),
        name: savedBusiness.name,
        publicKey: savedBusiness.publicKey,
        website: savedBusiness.website,
      },
      owner: {
        id: savedOwner._id.toString(),
        name: savedOwner.name,
        email: savedOwner.email,
        role: savedOwner.role,
      },
      access_token,
    };
  }
}

