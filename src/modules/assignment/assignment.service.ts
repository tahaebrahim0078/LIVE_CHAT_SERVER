import {
  Injectable,
  NotFoundException,
  Inject,
  forwardRef,
} from '@nestjs/common';
import { InjectRedis } from '@nestjs-modules/ioredis';
import type { Redis } from 'ioredis';
import { ConversationService } from '../conversation/conversation.service';
import { AgentStatusRedis } from '../agent/infra/agent-status.redis';
import { UserService } from '../user/user.service';
import { DashboardGateway } from '../../core/infra/websocket/events.gateway';
import { ConversationStatus } from '../../shared/types';

@Injectable()
export class AssignmentService {
  constructor(
    @InjectRedis() private readonly redis: Redis,
    @Inject(forwardRef(() => ConversationService))
    private conversationService: ConversationService,
    private agentStatusRedis: AgentStatusRedis,
    private userService: UserService,
    @Inject(forwardRef(() => DashboardGateway))
    private dashboardGateway: DashboardGateway,
  ) {}

  private getAgentsLoadKey(businessId: string): string {
    return `business:${businessId}:agents_load`;
  }

  private getPresenceKey(businessId: string, agentId: string): string {
    return `presence:business:${businessId}:${agentId}`;
  }

  /**
   * Get all online agents for a business
   */
  async getOnlineAgents(businessId: string): Promise<string[]> {
    const agents = await this.userService.findAgentsByBusiness(businessId);
    const onlineAgents: string[] = [];

    for (const agent of agents) {
      const status = await this.agentStatusRedis.getStatus(
        businessId,
        agent._id.toString(),
      );
      if (status?.online) {
        onlineAgents.push(agent._id.toString());
      }
    }

    return onlineAgents;
  }

  /**
   * Get agent load from sorted set
   */
  async getAgentLoad(businessId: string, agentId: string): Promise<number> {
    const key = this.getAgentsLoadKey(businessId);
    const score = await this.redis.zscore(key, agentId);
    return score ? parseInt(score.toString(), 10) : 0;
  }

  /**
   * Increment agent load
   */
  async incrementAgentLoad(
    businessId: string,
    agentId: string,
  ): Promise<number> {
    const key = this.getAgentsLoadKey(businessId);
    const newScore = await this.redis.zincrby(key, 1, agentId);
    return parseInt(newScore.toString(), 10);
  }

  /**
   * Decrement agent load
   */
  async decrementAgentLoad(
    businessId: string,
    agentId: string,
  ): Promise<number> {
    const key = this.getAgentsLoadKey(businessId);
    const score = await this.redis.zscore(key, agentId);
    if (!score || parseInt(score.toString(), 10) <= 0) {
      return 0;
    }
    const newScore = await this.redis.zincrby(key, -1, agentId);
    const finalScore = parseInt(newScore.toString(), 10);
    // Remove from set if load is 0
    if (finalScore <= 0) {
      await this.redis.zrem(key, agentId);
    }
    return finalScore;
  }

  /**
   * Get agent with lowest load
   * If multiple agents have the same load, pick randomly
   */
  async getAgentWithLowestLoad(
    businessId: string,
    onlineAgentIds: string[],
  ): Promise<string | null> {
    if (onlineAgentIds.length === 0) {
      return null;
    }

    const key = this.getAgentsLoadKey(businessId);
    const agentsWithLoad: Array<{ agentId: string; load: number }> = [];

    // Get load for each online agent
    for (const agentId of onlineAgentIds) {
      const load = await this.getAgentLoad(businessId, agentId);
      agentsWithLoad.push({ agentId, load });
    }

    if (agentsWithLoad.length === 0) {
      return null;
    }

    // Find minimum load
    const minLoad = Math.min(...agentsWithLoad.map((a) => a.load));

    // Get all agents with minimum load
    const agentsWithMinLoad = agentsWithLoad.filter((a) => a.load === minLoad);

    // Pick randomly if there are ties
    const randomIndex = Math.floor(Math.random() * agentsWithMinLoad.length);
    return agentsWithMinLoad[randomIndex].agentId;
  }

  /**
   * Set agent presence in hash
   */
  async setAgentPresence(
    businessId: string,
    agentId: string,
    isOnline: boolean,
  ): Promise<void> {
    const key = this.getPresenceKey(businessId, agentId);
    await this.redis.hset(key, {
      isOnline: isOnline.toString(),
      lastSeen: new Date().toISOString(),
    });
    // Set expiration (24 hours)
    await this.redis.expire(key, 86400);
  }

  /**
   * Get agent presence from hash
   */
  async getAgentPresence(
    businessId: string,
    agentId: string,
  ): Promise<{ isOnline: boolean; lastSeen: string } | null> {
    const key = this.getPresenceKey(businessId, agentId);
    const data = await this.redis.hgetall(key);
    if (!data || Object.keys(data).length === 0) {
      return null;
    }
    return {
      isOnline: data.isOnline === 'true',
      lastSeen: data.lastSeen,
    };
  }

  /**
   * Assign conversation to an agent
   */
  async assignConversation(
    conversationId: string,
    businessId: string,
  ): Promise<string | null> {
    // Get online agents
    const onlineAgents = await this.getOnlineAgents(businessId);

    if (onlineAgents.length === 0) {
      return null; // No online agents available
    }

    // Pick agent with lowest load (randomly if ties)
    const assignedAgentId = await this.getAgentWithLowestLoad(
      businessId,
      onlineAgents,
    );

    if (!assignedAgentId) {
      return null;
    }

    // Increment agent load
    await this.incrementAgentLoad(businessId, assignedAgentId);

    // Update conversation
    const conversation = await this.conversationService.findById(conversationId);
    if (!conversation) {
      throw new NotFoundException('Conversation not found');
    }

    await this.conversationService.updateAssignment(
      conversationId,
      assignedAgentId,
    );

    // Emit WebSocket event
    this.dashboardGateway.emitConversationAssigned(conversationId, assignedAgentId, {
      conversation: conversation.toObject(),
    });

    return assignedAgentId;
  }

  /**
   * Unassign conversation (when closed)
   */
  async unassignConversation(
    conversationId: string,
    businessId: string,
    agentId: string,
  ): Promise<void> {
    // Decrement agent load
    await this.decrementAgentLoad(businessId, agentId);
  }

  /**
   * Reassign conversation (when customer returns)
   */
  async reassignConversation(
    conversationId: string,
    businessId: string,
  ): Promise<string | null> {
    const conversation = await this.conversationService.findById(conversationId);
    if (!conversation) {
      throw new NotFoundException('Conversation not found');
    }

    // If conversation was previously assigned, decrement old agent's load
    if (conversation.lastAssignedAgentId) {
      await this.decrementAgentLoad(
        businessId,
        conversation.lastAssignedAgentId.toString(),
      );
    }

    // Reopen conversation if closed
    if (conversation.status === ConversationStatus.CLOSED) {
      await this.conversationService.markOpen(conversationId);
    }

    // Assign to new agent
    return this.assignConversation(conversationId, businessId);
  }
}

