import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { UnauthorizedException } from '@nestjs/common';
import { WidgetService } from './widget.service';
import { BusinessService } from '../business/business.service';
import { CustomerService } from '../customer/customer.service';
import * as crypto from 'crypto';

describe('WidgetService', () => {
  let service: WidgetService;
  let configService: ConfigService;
  let businessService: BusinessService;

  const mockConfigService = {
    getOrThrow: jest.fn().mockReturnValue('test-widget-secret'),
  };

  const mockBusinessService = {
    findByPublicKey: jest.fn(),
  };

  const mockCustomerService = {};

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        WidgetService,
        {
          provide: ConfigService,
          useValue: mockConfigService,
        },
        {
          provide: BusinessService,
          useValue: mockBusinessService,
        },
        {
          provide: CustomerService,
          useValue: mockCustomerService,
        },
      ],
    }).compile();

    service = module.get<WidgetService>(WidgetService);
    configService = module.get<ConfigService>(ConfigService);
    businessService = module.get<BusinessService>(BusinessService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('generateToken', () => {
    it('should generate HMAC token', () => {
      const businessPublicKey = 'test-key';
      const payload = { externalId: 'ext123' };

      const token = service.generateToken(businessPublicKey, payload);

      expect(token).toBeDefined();
      expect(typeof token).toBe('string');
      expect(token.length).toBeGreaterThan(0);
    });

    it('should generate same token for same input', () => {
      const businessPublicKey = 'test-key';
      const payload = { externalId: 'ext123' };

      const token1 = service.generateToken(businessPublicKey, payload);
      const token2 = service.generateToken(businessPublicKey, payload);

      expect(token1).toBe(token2);
    });
  });

  describe('validateSignature', () => {
    it('should return true for valid signature', () => {
      const businessPublicKey = 'test-key';
      const payload = { externalId: 'ext123' };
      const signature = service.generateToken(businessPublicKey, payload);

      const isValid = service.validateSignature(
        businessPublicKey,
        payload,
        signature,
      );

      expect(isValid).toBe(true);
    });

    it('should return false for invalid signature', () => {
      const businessPublicKey = 'test-key';
      const payload = { externalId: 'ext123' };
      const invalidSignature = 'invalid-signature';

      const isValid = service.validateSignature(
        businessPublicKey,
        payload,
        invalidSignature,
      );

      expect(isValid).toBe(false);
    });
  });

  describe('validateWidgetInit', () => {
    it('should validate successfully when business exists and signature is valid', async () => {
      const businessPublicKey = 'test-key';
      const payload = { externalId: 'ext123' };
      const signature = service.generateToken(businessPublicKey, payload);

      mockBusinessService.findByPublicKey.mockResolvedValue({
        _id: 'business123',
        publicKey: businessPublicKey,
      });

      await expect(
        service.validateWidgetInit(businessPublicKey, signature, payload),
      ).resolves.not.toThrow();
    });

    it('should throw UnauthorizedException when signature is invalid', async () => {
      const businessPublicKey = 'test-key';
      const payload = { externalId: 'ext123' };
      const invalidSignature = 'invalid-signature';

      mockBusinessService.findByPublicKey.mockResolvedValue({
        _id: 'business123',
        publicKey: businessPublicKey,
      });

      await expect(
        service.validateWidgetInit(
          businessPublicKey,
          invalidSignature,
          payload,
        ),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('should throw when business not found', async () => {
      const businessPublicKey = 'invalid-key';
      const payload = { externalId: 'ext123' };
      const signature = 'some-signature';

      mockBusinessService.findByPublicKey.mockRejectedValue(
        new Error('Business not found'),
      );

      await expect(
        service.validateWidgetInit(businessPublicKey, signature, payload),
      ).rejects.toThrow();
    });
  });
});

