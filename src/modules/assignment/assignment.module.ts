import { Module, forwardRef } from '@nestjs/common';
import { AssignmentService } from './assignment.service';
import { AssignmentController } from './assignment.controller';
import { ConversationModule } from '../conversation/conversation.module';
import { UserModule } from '../user/user.module';
import { AgentModule } from '../agent/agent.module';
import { WebSocketModule } from '../../core/infra/websocket/websocket.module';

@Module({
  imports: [
    forwardRef(() => ConversationModule),
    UserModule,
    AgentModule,
    forwardRef(() => WebSocketModule),
  ],
  controllers: [AssignmentController],
  providers: [AssignmentService],
  exports: [AssignmentService],
})
export class AssignmentModule {}

