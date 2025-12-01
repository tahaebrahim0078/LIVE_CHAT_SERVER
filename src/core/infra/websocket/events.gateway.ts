import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  OnGatewayConnection,
  OnGatewayDisconnect,
  MessageBody,
  ConnectedSocket,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { Logger, UnauthorizedException, Injectable, Inject, forwardRef } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { createAdapter } from '@socket.io/redis-adapter';
import Redis from 'ioredis';
import { BusinessService } from '../../../modules/business/business.service';
import { CustomerService } from '../../../modules/customer/customer.service';
import { MessageService } from '../../../modules/message/message.service';
import { ConversationService } from '../../../modules/conversation/conversation.service';
import { JwtPayload } from '../../../modules/auth/strategies/jwt.strategy';
import { MessageSenderType, ConversationStatus } from '../../../shared/types';

interface SocketAuth {
  type: 'user' | 'customer';
  userId?: string;
  customerId?: string;
  businessId: string;
  role?: string;
}

interface TypingState {
  conversationId: string;
  userId?: string;
  customerId?: string;
  isTyping: boolean;
}

@Injectable()
@WebSocketGateway({
  namespace: '/dashboard',
  cors: {
    origin: process.env.WEBSOCKET_ORIGIN || 'http://localhost:3000',
    credentials: true,
  },
})
export class DashboardGateway
  implements OnGatewayConnection, OnGatewayDisconnect
{
  @WebSocketServer()
  server: Server;

  private readonly logger = new Logger(DashboardGateway.name);
  private socketAuthMap = new Map<string, SocketAuth>();
  private typingMap = new Map<string, TypingState>();

  constructor(
    private configService: ConfigService,
    private jwtService: JwtService,
    private businessService: BusinessService,
    @Inject(forwardRef(() => MessageService))
    private messageService: MessageService,
    @Inject(forwardRef(() => ConversationService))
    private conversationService: ConversationService,
  ) {}

  async afterInit(server: Server) {
    // Setup Redis adapter for horizontal scaling
    try {
      const redisUrl = this.configService.getOrThrow<string>('redis.url');
      const pubClient = new Redis(redisUrl);
      const subClient = new Redis(redisUrl);

      server.adapter(createAdapter(pubClient, subClient));
      this.logger.log('Redis adapter initialized for dashboard namespace');
    } catch (error) {
      this.logger.error(`Failed to initialize Redis adapter: ${error.message}`);
    }
  }

  async handleConnection(client: Socket) {
    try {
      const auth = await this.authenticateSocket(client);
      this.socketAuthMap.set(client.id, auth);

      if (auth.type === 'user') {
        client.join(`agent:${auth.userId}`);
        client.join(`business:${auth.businessId}`);
        this.logger.log(`Agent ${auth.userId} connected to dashboard`);
      }
    } catch (error) {
      this.logger.error(`Connection error: ${error.message}`);
      client.disconnect();
    }
  }

  handleDisconnect(client: Socket) {
    const auth = this.socketAuthMap.get(client.id);
    if (auth) {
      this.logger.log(`Agent disconnected: ${auth.userId}`);
      this.socketAuthMap.delete(client.id);
      // Clean up typing state
      for (const [key, value] of this.typingMap.entries()) {
        if (value.userId === auth.userId) {
          this.typingMap.delete(key);
        }
      }
    }
  }

  private async authenticateSocket(client: Socket): Promise<SocketAuth> {
    const token =
      client.handshake.auth?.token ||
      client.handshake.headers?.authorization?.replace('Bearer ', '');

    if (!token) {
      throw new UnauthorizedException('Authentication required');
    }

    try {
      const payload = this.jwtService.verify<JwtPayload>(token);
      return {
        type: 'user',
        userId: payload.sub,
        businessId: payload.businessId,
        role: payload.role,
      };
    } catch (error) {
      throw new UnauthorizedException('Invalid JWT token');
    }
  }

  // Emit events to agents
  emitConversationAssigned(
    conversationId: string,
    agentId: string,
    data: any,
  ): void {
    this.server.to(`agent:${agentId}`).emit('conversation.assigned', {
      conversationId,
      ...data,
    });
  }

  emitConversationMessage(conversationId: string, message: any): void {
    this.server
      .to(`conversation:${conversationId}`)
      .emit('conversation.message', message);
  }

  emitConversationUpdated(conversationId: string, data: any): void {
    this.server
      .to(`conversation:${conversationId}`)
      .emit('conversation.updated', {
        conversationId,
        ...data,
      });
  }

  emitAgentPresence(
    businessId: string,
    agentId: string,
    isOnline: boolean,
  ): void {
    this.server.to(`business:${businessId}`).emit('agent.presence', {
      agentId,
      isOnline,
    });
  }

  // Client → Server events
  @SubscribeMessage('message:send')
  async handleMessage(
    @MessageBody()
    data: { conversationId: string; body: string; attachments?: string[] },
    @ConnectedSocket() client: Socket,
  ) {
    const auth = this.socketAuthMap.get(client.id);
    if (!auth || auth.type !== 'user') {
      throw new UnauthorizedException('Not authenticated as agent');
    }

    const message = await this.messageService.createMessage({
      businessId: auth.businessId,
      conversationId: data.conversationId,
      senderId: auth.userId!,
      senderType: MessageSenderType.AGENT,
      body: data.body,
      attachments: data.attachments,
    });

    this.emitConversationMessage(data.conversationId, message);

    return { success: true, messageId: message._id.toString() };
  }

  @SubscribeMessage('conversation:join')
  async handleJoinConversation(
    @MessageBody() data: { conversationId: string },
    @ConnectedSocket() client: Socket,
  ) {
    const auth = this.socketAuthMap.get(client.id);
    if (!auth) {
      throw new UnauthorizedException('Not authenticated');
    }

    client.join(`conversation:${data.conversationId}`);
    return { success: true, conversationId: data.conversationId };
  }

  @SubscribeMessage('typing:start')
  async handleTypingStart(
    @MessageBody() data: { conversationId: string },
    @ConnectedSocket() client: Socket,
  ) {
    const auth = this.socketAuthMap.get(client.id);
    if (!auth || auth.type !== 'user') {
      throw new UnauthorizedException('Not authenticated as agent');
    }

    const typingKey = `${data.conversationId}:${auth.userId}`;
    this.typingMap.set(typingKey, {
      conversationId: data.conversationId,
      userId: auth.userId,
      isTyping: true,
    });

    // Emit to other participants in the conversation
    client.to(`conversation:${data.conversationId}`).emit('typing:start', {
      conversationId: data.conversationId,
      agentId: auth.userId,
    });
  }

  @SubscribeMessage('typing:stop')
  async handleTypingStop(
    @MessageBody() data: { conversationId: string },
    @ConnectedSocket() client: Socket,
  ) {
    const auth = this.socketAuthMap.get(client.id);
    if (!auth || auth.type !== 'user') {
      throw new UnauthorizedException('Not authenticated as agent');
    }

    const typingKey = `${data.conversationId}:${auth.userId}`;
    this.typingMap.delete(typingKey);

    client.to(`conversation:${data.conversationId}`).emit('typing:stop', {
      conversationId: data.conversationId,
      agentId: auth.userId,
    });
  }

  @SubscribeMessage('presence:update')
  async handlePresenceUpdate(
    @MessageBody() data: { isOnline: boolean },
    @ConnectedSocket() client: Socket,
  ) {
    const auth = this.socketAuthMap.get(client.id);
    if (!auth || auth.type !== 'user') {
      throw new UnauthorizedException('Not authenticated as agent');
    }

    this.emitAgentPresence(auth.businessId, auth.userId!, data.isOnline);
    return { success: true };
  }
}

@Injectable()
@WebSocketGateway({
  namespace: '/widget',
  cors: {
    origin: '*', // Widget can be embedded anywhere
    credentials: true,
  },
})
export class WidgetGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  private readonly logger = new Logger(WidgetGateway.name);
  private socketAuthMap = new Map<string, SocketAuth>();
  private typingMap = new Map<string, TypingState>();

  constructor(
    private configService: ConfigService,
    private businessService: BusinessService,
    private customerService: CustomerService,
    @Inject(forwardRef(() => MessageService))
    private messageService: MessageService,
    @Inject(forwardRef(() => ConversationService))
    private conversationService: ConversationService,
  ) {}

  async afterInit(server: Server) {
    // Setup Redis adapter for horizontal scaling
    try {
      const redisUrl = this.configService.getOrThrow<string>('redis.url');
      const pubClient = new Redis(redisUrl);
      const subClient = new Redis(redisUrl);

      server.adapter(createAdapter(pubClient, subClient));
      this.logger.log('Redis adapter initialized for widget namespace');
    } catch (error) {
      this.logger.error(`Failed to initialize Redis adapter: ${error.message}`);
    }
  }

  async handleConnection(client: Socket) {
    try {
      const auth = await this.authenticateSocket(client);
      this.socketAuthMap.set(client.id, auth);

      if (auth.type === 'customer') {
        client.join(`customer:${auth.customerId}`);
        this.logger.log(`Customer ${auth.customerId} connected to widget`);
      }
    } catch (error) {
      this.logger.error(`Connection error: ${error.message}`);
      client.disconnect();
    }
  }

  handleDisconnect(client: Socket) {
    const auth = this.socketAuthMap.get(client.id);
    if (auth) {
      this.logger.log(`Customer disconnected: ${auth.customerId}`);
      this.socketAuthMap.delete(client.id);
      // Clean up typing state
      for (const [key, value] of this.typingMap.entries()) {
        if (value.customerId === auth.customerId) {
          this.typingMap.delete(key);
        }
      }
    }
  }

  private async authenticateSocket(client: Socket): Promise<SocketAuth> {
    const businessPublicKey = client.handshake.auth?.businessPublicKey;
    const externalId =
      client.handshake.auth?.externalId || client.handshake.auth?.sessionToken;

    if (!businessPublicKey || !externalId) {
      throw new UnauthorizedException(
        'Business public key and external ID required',
      );
    }

    const business =
      await this.businessService.findByPublicKey(businessPublicKey);
    const customer = await this.customerService.findByExternalId(
      business._id,
      externalId,
    );

    if (!customer) {
      throw new UnauthorizedException('Customer not found');
    }

    return {
      type: 'customer',
      customerId: customer._id.toString(),
      businessId: business._id.toString(),
    };
  }

  // Emit events to widget
  emitConversationMessage(conversationId: string, message: any): void {
    this.server
      .to(`conversation:${conversationId}`)
      .emit('conversation.message', message);
  }

  emitConversationStatus(
    conversationId: string,
    status: ConversationStatus,
  ): void {
    this.server
      .to(`conversation:${conversationId}`)
      .emit('conversation.status', {
        conversationId,
        status,
      });
  }

  emitMessageDelivered(conversationId: string, messageId: string): void {
    this.server.to(`conversation:${conversationId}`).emit('message.delivered', {
      conversationId,
      messageId,
    });
  }

  emitMessageRead(conversationId: string, messageId: string): void {
    this.server.to(`conversation:${conversationId}`).emit('message.read', {
      conversationId,
      messageId,
    });
  }

  // Client → Server events
  @SubscribeMessage('message:send')
  async handleMessage(
    @MessageBody()
    data: { conversationId: string; body: string; attachments?: string[] },
    @ConnectedSocket() client: Socket,
  ) {
    const auth = this.socketAuthMap.get(client.id);
    if (!auth || auth.type !== 'customer') {
      throw new UnauthorizedException('Not authenticated as customer');
    }

    const message = await this.messageService.createMessage({
      businessId: auth.businessId,
      conversationId: data.conversationId,
      senderId: auth.customerId!,
      senderType: MessageSenderType.CUSTOMER,
      body: data.body,
      attachments: data.attachments,
    });

    this.emitConversationMessage(data.conversationId, message);

    return { success: true, messageId: message._id.toString() };
  }

  @SubscribeMessage('conversation:join')
  async handleJoinConversation(
    @MessageBody() data: { conversationId: string },
    @ConnectedSocket() client: Socket,
  ) {
    const auth = this.socketAuthMap.get(client.id);
    if (!auth) {
      throw new UnauthorizedException('Not authenticated');
    }

    client.join(`conversation:${data.conversationId}`);
    return { success: true, conversationId: data.conversationId };
  }

  @SubscribeMessage('typing:start')
  async handleTypingStart(
    @MessageBody() data: { conversationId: string },
    @ConnectedSocket() client: Socket,
  ) {
    const auth = this.socketAuthMap.get(client.id);
    if (!auth || auth.type !== 'customer') {
      throw new UnauthorizedException('Not authenticated as customer');
    }

    const typingKey = `${data.conversationId}:${auth.customerId}`;
    this.typingMap.set(typingKey, {
      conversationId: data.conversationId,
      customerId: auth.customerId,
      isTyping: true,
    });

    client.to(`conversation:${data.conversationId}`).emit('typing:start', {
      conversationId: data.conversationId,
      customerId: auth.customerId,
    });
  }

  @SubscribeMessage('typing:stop')
  async handleTypingStop(
    @MessageBody() data: { conversationId: string },
    @ConnectedSocket() client: Socket,
  ) {
    const auth = this.socketAuthMap.get(client.id);
    if (!auth || auth.type !== 'customer') {
      throw new UnauthorizedException('Not authenticated as customer');
    }

    const typingKey = `${data.conversationId}:${auth.customerId}`;
    this.typingMap.delete(typingKey);

    client.to(`conversation:${data.conversationId}`).emit('typing:stop', {
      conversationId: data.conversationId,
      customerId: auth.customerId,
    });
  }

  @SubscribeMessage('message:delivered')
  async handleMessageDelivered(
    @MessageBody() data: { conversationId: string; messageId: string },
    @ConnectedSocket() client: Socket,
  ) {
    const auth = this.socketAuthMap.get(client.id);
    if (!auth) {
      throw new UnauthorizedException('Not authenticated');
    }

    this.emitMessageDelivered(data.conversationId, data.messageId);
    return { success: true };
  }

  @SubscribeMessage('message:read')
  async handleMessageRead(
    @MessageBody() data: { conversationId: string; messageId: string },
    @ConnectedSocket() client: Socket,
  ) {
    const auth = this.socketAuthMap.get(client.id);
    if (!auth) {
      throw new UnauthorizedException('Not authenticated');
    }

    this.emitMessageRead(data.conversationId, data.messageId);
    return { success: true };
  }
}
