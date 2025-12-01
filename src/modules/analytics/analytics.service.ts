import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import {
  Conversation,
  ConversationDocument,
} from '../conversation/infra/schemas/conversation.schema';
import { ConversationStatus } from '../../shared/types';

export interface AnalyticsMetrics {
  averageHandleTime?: number;
  firstResponseTime?: number;
  countsByStatus: {
    open: number;
    assigned: number;
    in_progress: number;
    closed: number;
  };
}

@Injectable()
export class AnalyticsService {
  constructor(
    @InjectModel(Conversation.name)
    private conversationModel: Model<ConversationDocument>,
  ) {}

  async getBusinessMetrics(
    businessId: string,
  ): Promise<AnalyticsMetrics> {
    const businessObjectId = new Types.ObjectId(businessId);

    const [ahtResult, frtResult, statusCounts] = await Promise.all([
      this.calculateAHT(businessObjectId),
      this.calculateFRT(businessObjectId),
      this.getStatusCounts(businessObjectId),
    ]);

    return {
      averageHandleTime: ahtResult,
      firstResponseTime: frtResult,
      countsByStatus: statusCounts,
    };
  }

  async getAgentMetrics(
    businessId: string,
    agentId: string,
  ): Promise<AnalyticsMetrics> {
    const businessObjectId = new Types.ObjectId(businessId);
    const agentObjectId = new Types.ObjectId(agentId);

    const [ahtResult, frtResult, statusCounts] = await Promise.all([
      this.calculateAHT(businessObjectId, agentObjectId),
      this.calculateFRT(businessObjectId, agentObjectId),
      this.getStatusCounts(businessObjectId, agentObjectId),
    ]);

    return {
      averageHandleTime: ahtResult,
      firstResponseTime: frtResult,
      countsByStatus: statusCounts,
    };
  }

  private async calculateAHT(
    businessId: Types.ObjectId,
    agentId?: Types.ObjectId,
  ): Promise<number | undefined> {
    const match: any = {
      businessId,
      status: ConversationStatus.CLOSED,
      assignedAt: { $exists: true },
      closedAt: { $exists: true },
    };

    if (agentId) {
      match.agentId = agentId;
    }

    const result = await this.conversationModel.aggregate([
      { $match: match },
      {
        $project: {
          handleTime: {
            $subtract: ['$closedAt', '$assignedAt'],
          },
        },
      },
      {
        $group: {
          _id: null,
          avgHandleTime: { $avg: '$handleTime' },
        },
      },
    ]);

    if (result.length === 0 || !result[0].avgHandleTime) {
      return undefined;
    }

    return Math.round(result[0].avgHandleTime / 1000 / 60);
  }

  private async calculateFRT(
    businessId: Types.ObjectId,
    agentId?: Types.ObjectId,
  ): Promise<number | undefined> {
    const match: any = {
      businessId,
      startedAt: { $exists: true },
      firstResponseAt: { $exists: true },
    };

    if (agentId) {
      match.agentId = agentId;
    }

    const result = await this.conversationModel.aggregate([
      { $match: match },
      {
        $project: {
          responseTime: {
            $subtract: ['$firstResponseAt', '$startedAt'],
          },
        },
      },
      {
        $group: {
          _id: null,
          avgResponseTime: { $avg: '$responseTime' },
        },
      },
    ]);

    if (result.length === 0 || !result[0].avgResponseTime) {
      return undefined;
    }

    return Math.round(result[0].avgResponseTime / 1000 / 60);
  }

  private async getStatusCounts(
    businessId: Types.ObjectId,
    agentId?: Types.ObjectId,
  ): Promise<{
    open: number;
    assigned: number;
    in_progress: number;
    closed: number;
  }> {
    const match: any = { businessId };

    if (agentId) {
      match.agentId = agentId;
    }

    const result = await this.conversationModel.aggregate([
      { $match: match },
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 },
        },
      },
    ]);

    const counts = {
      open: 0,
      assigned: 0,
      in_progress: 0,
      closed: 0,
    };

    result.forEach((item) => {
      if (item._id in counts) {
        counts[item._id as keyof typeof counts] = item.count;
      }
    });

    return counts;
  }
}

