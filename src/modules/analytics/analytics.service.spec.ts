import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { AnalyticsService } from './analytics.service';
import { Conversation, ConversationDocument } from '../conversation/infra/schemas/conversation.schema';
import { Message, MessageDocument } from '../message/infra/schemas/message.schema';
import { AnalyticsEvent, AnalyticsEventDocument } from './infra/schemas/analytics-event.schema';
import { AnalyticsMetrics, AnalyticsMetricsDocument } from './infra/schemas/analytics-metrics.schema';
import { ConversationStatus, MessageSenderType } from '../../shared/types';

describe('AnalyticsService', () => {
  let service: AnalyticsService;
  let conversationModel: any;
  let messageModel: any;
  let analyticsMetricsModel: any;

  const mockConversation = {
    _id: 'conv123',
    businessId: 'business123',
    status: ConversationStatus.OPEN,
    startedAt: new Date(),
    closedAt: null,
  };

  const mockMetrics = {
    _id: 'metrics123',
    businessId: 'business123',
    totalConversations: 10,
    activeConversations: 5,
    avgFirstResponseTime: 2,
    avgHandleTime: 15,
    statusCounts: { open: 3, in_progress: 2, closed: 5 },
    calculatedAt: new Date(),
  };

  beforeEach(async () => {
    const mockConversationModel = {
      countDocuments: jest.fn(),
      find: jest.fn(),
      distinct: jest.fn(),
      aggregate: jest.fn(),
    };

    const mockMessageModel = {
      aggregate: jest.fn(),
    };

    const mockAnalyticsEventModel = {};

    const mockAnalyticsMetricsModel = {
      findOne: jest.fn(),
      find: jest.fn(),
      findOneAndUpdate: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AnalyticsService,
        {
          provide: getModelToken(Conversation.name),
          useValue: mockConversationModel,
        },
        {
          provide: getModelToken(Message.name),
          useValue: mockMessageModel,
        },
        {
          provide: getModelToken(AnalyticsEvent.name),
          useValue: mockAnalyticsEventModel,
        },
        {
          provide: getModelToken(AnalyticsMetrics.name),
          useValue: mockAnalyticsMetricsModel,
        },
      ],
    }).compile();

    service = module.get<AnalyticsService>(AnalyticsService);
    conversationModel = module.get(getModelToken(Conversation.name));
    messageModel = module.get(getModelToken(Message.name));
    analyticsMetricsModel = module.get(getModelToken(AnalyticsMetrics.name));
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('getSummary', () => {
    it('should return cached metrics if recent', async () => {
      const businessId = 'business123';

      analyticsMetricsModel.findOne.mockReturnValue({
        sort: jest.fn().mockReturnValue({
          exec: jest.fn().mockResolvedValue(mockMetrics),
        }),
      });

      const result = await service.getSummary(businessId);

      expect(result.totalConversations).toBe(10);
      expect(result.activeConversations).toBe(5);
    });

    it('should calculate summary when no cached metrics', async () => {
      const businessId = 'business123';

      analyticsMetricsModel.findOne.mockReturnValue({
        sort: jest.fn().mockReturnValue({
          exec: jest.fn().mockResolvedValue(null),
        }),
      });

      conversationModel.countDocuments.mockReturnValue({
        exec: jest.fn().mockResolvedValue(10),
      });

      conversationModel.find.mockReturnValue({
        aggregate: jest.fn().mockReturnValue({
          exec: jest.fn().mockResolvedValue([
            { _id: ConversationStatus.OPEN, count: 3 },
            { _id: ConversationStatus.IN_PROGRESS, count: 2 },
            { _id: ConversationStatus.CLOSED, count: 5 },
          ]),
        }),
      });

      messageModel.aggregate.mockReturnValue({
        exec: jest.fn().mockResolvedValue([]),
      });

      const result = await service.getSummary(businessId);

      expect(result).toBeDefined();
      expect(result.totalConversations).toBe(10);
    });
  });

  describe('getAgents', () => {
    it('should return agent analytics', async () => {
      const businessId = 'business123';

      analyticsMetricsModel.find.mockReturnValue({
        populate: jest.fn().mockReturnValue({
          sort: jest.fn().mockReturnValue({
            exec: jest.fn().mockResolvedValue([
              {
                _id: 'metrics123',
                agentId: { _id: 'agent123', name: 'Agent One' },
                totalConversations: 5,
                activeConversations: 2,
                avgFirstResponseTime: 3,
                avgHandleTime: 12,
                conversationsPerAgent: 5,
              },
            ]),
          }),
        }),
      });

      const result = await service.getAgents(businessId);

      expect(result).toBeDefined();
      expect(result.length).toBeGreaterThan(0);
    });
  });
});

