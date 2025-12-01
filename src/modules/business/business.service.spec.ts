import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { NotFoundException } from '@nestjs/common';
import { BusinessService } from './business.service';
import { Business, BusinessDocument } from './infra/schemas/business.schema';
import { Model } from 'mongoose';

describe('BusinessService', () => {
  let service: BusinessService;
  let model: Model<BusinessDocument>;

  const mockBusiness = {
    _id: 'business123',
    name: 'Test Business',
    publicKey: 'test-public-key',
    website: 'https://test.com',
    widgetConfig: { allowedOrigins: ['*'] },
    save: jest.fn().mockResolvedValue(true),
  };

  const mockBusinessModel = {
    findOne: jest.fn(),
    findById: jest.fn(),
    create: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BusinessService,
        {
          provide: getModelToken(Business.name),
          useValue: mockBusinessModel,
        },
      ],
    }).compile();

    service = module.get<BusinessService>(BusinessService);
    model = module.get<Model<BusinessDocument>>(getModelToken(Business.name));
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('findByPublicKey', () => {
    it('should return business when found', async () => {
      mockBusinessModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue(mockBusiness),
      });

      const result = await service.findByPublicKey('test-public-key');

      expect(result).toEqual(mockBusiness);
      expect(mockBusinessModel.findOne).toHaveBeenCalledWith({
        publicKey: 'test-public-key',
      });
    });

    it('should throw NotFoundException when business not found', async () => {
      mockBusinessModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue(null),
      });

      await expect(service.findByPublicKey('invalid-key')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('findBusinessById', () => {
    it('should return business when found', async () => {
      mockBusinessModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(mockBusiness),
      });

      const result = await service.findBusinessById('business123');

      expect(result).toEqual(mockBusiness);
      expect(mockBusinessModel.findById).toHaveBeenCalledWith('business123');
    });

    it('should throw NotFoundException when business not found', async () => {
      mockBusinessModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(null),
      });

      await expect(service.findBusinessById('invalid-id')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('create', () => {
    it('should create and save business', async () => {
      const dto = {
        name: 'New Business',
        publicKey: 'new-public-key',
        website: 'https://new.com',
        widgetConfig: { allowedOrigins: ['*'] },
      };

      const newBusiness = {
        ...mockBusiness,
        ...dto,
        save: jest.fn().mockResolvedValue({ ...mockBusiness, ...dto }),
      };

      mockBusinessModel.create = jest.fn().mockReturnValue(newBusiness);

      const result = await service.create(dto);

      expect(mockBusinessModel.create).toHaveBeenCalled();
      expect(result).toBeDefined();
    });
  });
});

