import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Business, BusinessDocument } from './infra/schemas/business.schema';
import { CreateBusinessDto } from './dto/create-business.dto';

@Injectable()
export class BusinessService {
  constructor(
    @InjectModel(Business.name) private businessModel: Model<BusinessDocument>,
  ) {}

  async findByPublicKey(publicKey: string): Promise<BusinessDocument> {
    const business = await this.businessModel.findOne({ publicKey }).exec();
    if (!business) {
      throw new NotFoundException('Business not found');
    }
    return business;
  }

  async findBusinessById(businessId: string): Promise<BusinessDocument> {
    const business = await this.businessModel.findById(businessId).exec();
    if (!business) {
      throw new NotFoundException('Business not found');
    }
    return business;
  }

  async create(dto: CreateBusinessDto): Promise<BusinessDocument> {
    const business = new this.businessModel({
      name: dto.name,
      publicKey: dto.publicKey,
      website: dto.website,
      widgetConfig: dto.widgetConfig,
    });
    return business.save();
  }
}
