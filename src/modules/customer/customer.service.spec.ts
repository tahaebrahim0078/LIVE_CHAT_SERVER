import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { CustomerService } from './customer.service';
import { Customer, CustomerDocument } from './infra/schemas/customer.schema';
import { WidgetInitDto } from '../../shared/dto/widget-init.dto';

describe('CustomerService', () => {
  let service: CustomerService;
  let model: Model<CustomerDocument>;

  const mockCustomerModel = {
    findOneAndUpdate: jest.fn(),
    findOne: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CustomerService,
        {
          provide: getModelToken(Customer.name),
          useValue: mockCustomerModel,
        },
      ],
    }).compile();

    service = module.get<CustomerService>(CustomerService);
    model = module.get<Model<CustomerDocument>>(getModelToken(Customer.name));
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('upsertCustomer', () => {
    it('should create a new customer with generated externalId when none provided', async () => {
      const businessId = { toString: () => 'business123' } as any;
      const dto: WidgetInitDto = {
        businessPublicKey: 'test-key',
      };

      const mockCustomer = {
        _id: 'customer123',
        businessId,
        externalId: 'session_uuid',
        firstSeenAt: new Date(),
        save: jest.fn().mockResolvedValue(true),
      };

      mockCustomerModel.findOneAndUpdate.mockResolvedValue(mockCustomer);

      const result = await service.upsertCustomer(businessId, dto);

      expect(mockCustomerModel.findOneAndUpdate).toHaveBeenCalled();
      expect(result).toBeDefined();
    });

    it('should use provided externalId when available', async () => {
      const businessId = { toString: () => 'business123' } as any;
      const dto: WidgetInitDto = {
        businessPublicKey: 'test-key',
        externalId: 'user123',
      };

      const mockCustomer = {
        _id: 'customer123',
        businessId,
        externalId: 'user123',
        firstSeenAt: new Date(),
        save: jest.fn().mockResolvedValue(true),
      };

      mockCustomerModel.findOneAndUpdate.mockResolvedValue(mockCustomer);

      const result = await service.upsertCustomer(businessId, dto);

      expect(mockCustomerModel.findOneAndUpdate).toHaveBeenCalledWith(
        { businessId, externalId: 'user123' },
        expect.any(Object),
        { upsert: true, new: true },
      );
      expect(result).toBeDefined();
    });
  });
});

