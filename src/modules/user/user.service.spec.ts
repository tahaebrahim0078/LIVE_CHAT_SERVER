import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { ConflictException } from '@nestjs/common';
import { UserService } from './user.service';
import { User, UserDocument } from './infra/schemas/user.schema';
import { UserRole } from '../../shared/types';
import * as bcrypt from 'bcrypt';

jest.mock('bcrypt');

describe('UserService', () => {
  let service: UserService;
  let model: any;

  const mockUser = {
    _id: 'user123',
    businessId: 'business123',
    name: 'Test User',
    email: 'test@example.com',
    role: UserRole.AGENT,
    passwordHash: 'hashed_password',
    save: jest.fn().mockResolvedValue(true),
    toObject: jest.fn().mockReturnValue({
      _id: 'user123',
      name: 'Test User',
      email: 'test@example.com',
    }),
  };

  const mockUserModel = {
    findOne: jest.fn(),
    findById: jest.fn(),
    create: jest.fn(),
    find: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UserService,
        {
          provide: getModelToken(User.name),
          useValue: mockUserModel,
        },
      ],
    }).compile();

    service = module.get<UserService>(UserService);
    model = module.get(getModelToken(User.name));
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('create', () => {
    it('should create new user', async () => {
      const businessId = 'business123';
      const dto = {
        name: 'New User',
        email: 'new@example.com',
        password: 'password123',
        role: UserRole.AGENT,
      };

      mockUserModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue(null),
      });

      (bcrypt.hash as jest.Mock).mockResolvedValue('hashed_password');

      const newUser = {
        ...mockUser,
        ...dto,
        passwordHash: 'hashed_password',
        save: jest.fn().mockResolvedValue({ ...mockUser, ...dto }),
      };

      mockUserModel.create = jest.fn().mockReturnValue(newUser);

      const result = await service.create(businessId, dto);

      expect(mockUserModel.findOne).toHaveBeenCalledWith({ email: dto.email });
      expect(bcrypt.hash).toHaveBeenCalledWith(dto.password, 10);
      expect(result).toBeDefined();
    });

    it('should throw ConflictException if email already exists', async () => {
      const businessId = 'business123';
      const dto = {
        name: 'New User',
        email: 'existing@example.com',
        password: 'password123',
        role: UserRole.AGENT,
      };

      mockUserModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue(mockUser),
      });

      await expect(service.create(businessId, dto)).rejects.toThrow(
        ConflictException,
      );
    });
  });

  describe('findAgentsByBusiness', () => {
    it('should return agents for business', async () => {
      const businessId = 'business123';
      const agents = [mockUser];

      mockUserModel.find.mockReturnValue({
        select: jest.fn().mockReturnValue({
          exec: jest.fn().mockResolvedValue(agents),
        }),
      });

      const result = await service.findAgentsByBusiness(businessId);

      expect(result).toEqual(agents);
      expect(mockUserModel.find).toHaveBeenCalled();
    });
  });

  describe('findById', () => {
    it('should return user when found', async () => {
      mockUserModel.findById.mockReturnValue({
        select: jest.fn().mockReturnValue({
          exec: jest.fn().mockResolvedValue(mockUser),
        }),
      });

      const result = await service.findById('user123');

      expect(result).toEqual(mockUser);
    });

    it('should return null when user not found', async () => {
      mockUserModel.findById.mockReturnValue({
        select: jest.fn().mockReturnValue({
          exec: jest.fn().mockResolvedValue(null),
        }),
      });

      const result = await service.findById('invalid-id');

      expect(result).toBeNull();
    });
  });

  describe('findByEmail', () => {
    it('should return user when found', async () => {
      mockUserModel.findOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue(mockUser),
      });

      const result = await service.findByEmail('test@example.com');

      expect(result).toEqual(mockUser);
    });
  });
});

