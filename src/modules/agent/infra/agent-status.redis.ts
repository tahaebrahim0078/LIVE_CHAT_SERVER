import { Injectable } from '@nestjs/common';
import { InjectRedis } from '@nestjs-modules/ioredis';
import type { Redis } from 'ioredis';

export interface AgentStatus {
  online: boolean;
  lastSeen: string;
  currentConversationId?: string;
}

@Injectable()
export class AgentStatusRedis {
  constructor(@InjectRedis() private readonly redis: Redis) {}

  private getKey(businessId: string, agentId: string): string {
    return `agent:${businessId}:${agentId}:status`;
  }

  async setStatus(
    businessId: string,
    agentId: string,
    status: AgentStatus,
  ): Promise<void> {
    const key = this.getKey(businessId, agentId);
    await this.redis.set(key, JSON.stringify(status));
  }

  async getStatus(
    businessId: string,
    agentId: string,
  ): Promise<AgentStatus | null> {
    const key = this.getKey(businessId, agentId);
    const data = await this.redis.get(key);
    return data ? JSON.parse(data) : null;
  }

  async setOnline(businessId: string, agentId: string): Promise<void> {
    const status = await this.getStatus(businessId, agentId);
    await this.setStatus(businessId, agentId, {
      online: true,
      lastSeen: new Date().toISOString(),
      currentConversationId: status?.currentConversationId,
    });
  }

  async setOffline(businessId: string, agentId: string): Promise<void> {
    const status = await this.getStatus(businessId, agentId);
    await this.setStatus(businessId, agentId, {
      online: false,
      lastSeen: new Date().toISOString(),
      currentConversationId: status?.currentConversationId,
    });
  }

  async setCurrentConversation(
    businessId: string,
    agentId: string,
    conversationId: string | undefined,
  ): Promise<void> {
    const status = await this.getStatus(businessId, agentId);
    await this.setStatus(businessId, agentId, {
      online: status?.online ?? false,
      lastSeen: new Date().toISOString(),
      currentConversationId: conversationId,
    });
  }

  async deleteStatus(businessId: string, agentId: string): Promise<void> {
    const key = this.getKey(businessId, agentId);
    await this.redis.del(key);
  }
}

