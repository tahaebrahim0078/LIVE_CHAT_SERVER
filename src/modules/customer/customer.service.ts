import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { v4 as uuidv4 } from 'uuid';
import { Customer, CustomerDocument } from './infra/schemas/customer.schema';
import { WidgetInitDto } from '../../shared/dto/widget-init.dto';

@Injectable()
export class CustomerService {
  constructor(
    @InjectModel(Customer.name) private customerModel: Model<CustomerDocument>,
  ) {}

  async upsertCustomer(
    businessId: Types.ObjectId,
    dto: WidgetInitDto,
  ): Promise<CustomerDocument> {
    const now = new Date();
    let externalId = dto.externalId || dto.sessionToken;

    if (!externalId) {
      externalId = `session_${uuidv4()}`;
    }

    const customerData: any = {
      businessId,
      externalId,
      lastSeenAt: now,
    };

    if (dto.customer) {
      if (dto.customer.name) customerData.name = dto.customer.name;
      if (dto.customer.email) customerData.email = dto.customer.email;
      if (dto.customer.phone) customerData.phone = dto.customer.phone;
      if (dto.customer.avatar) customerData.avatar = dto.customer.avatar;
      if (dto.customer.metadata) customerData.metadata = dto.customer.metadata;
    }

    const customer = await this.customerModel.findOneAndUpdate(
      { businessId, externalId },
      {
        $set: customerData,
        $setOnInsert: { firstSeenAt: now },
      },
      { upsert: true, new: true },
    );

    if (!customer.firstSeenAt) {
      customer.firstSeenAt = now;
      await customer.save();
    }

    return customer;
  }

  async findByExternalId(
    businessId: Types.ObjectId,
    externalId: string,
  ): Promise<CustomerDocument | null> {
    return this.customerModel.findOne({ businessId, externalId }).exec();
  }

  async createOrFindCustomer(
    businessId: string,
    externalId?: string,
    sessionToken?: string,
  ): Promise<CustomerDocument> {
    const businessObjectId = new Types.ObjectId(businessId);
    const identifier = externalId || sessionToken;

    if (!identifier) {
      throw new NotFoundException('externalId or sessionToken is required');
    }

    const existing = await this.customerModel
      .findOne({
        businessId: businessObjectId,
        externalId: identifier,
      })
      .exec();

    if (existing) {
      return existing;
    }

    const now = new Date();
    const customer = new this.customerModel({
      businessId: businessObjectId,
      externalId: identifier,
      firstSeenAt: now,
      lastSeenAt: now,
    });

    return customer.save();
  }

  async updateLastSeen(customerId: string): Promise<void> {
    await this.customerModel
      .updateOne(
        { _id: new Types.ObjectId(customerId) },
        { $set: { lastSeenAt: new Date() } },
      )
      .exec();
  }

  async ensureCustomerBelongsToBusiness(
    customerId: string,
    businessId: string,
  ): Promise<CustomerDocument> {
    const customer = await this.customerModel
      .findOne({
        _id: new Types.ObjectId(customerId),
        businessId: new Types.ObjectId(businessId),
      })
      .exec();

    if (!customer) {
      throw new ForbiddenException(
        'Customer does not belong to this business',
      );
    }

    return customer;
  }

  async findById(customerId: string): Promise<CustomerDocument | null> {
    return this.customerModel.findById(customerId).exec();
  }

  async updateCustomer(
    customerId: string,
    updateData: {
      name?: string;
      email?: string;
      phone?: string;
      avatar?: string;
      metadata?: Record<string, any>;
    },
  ): Promise<CustomerDocument> {
    const customer = await this.customerModel
      .findByIdAndUpdate(
        customerId,
        { $set: updateData },
        { new: true },
      )
      .exec();

    if (!customer) {
      throw new NotFoundException('Customer not found');
    }

    return customer;
  }
}
