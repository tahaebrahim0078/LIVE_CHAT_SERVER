import { Module } from '@nestjs/common';
import { AgentStatusRedis } from './infra/agent-status.redis';

@Module({
  providers: [AgentStatusRedis],
  exports: [AgentStatusRedis],
})
export class AgentModule {}

