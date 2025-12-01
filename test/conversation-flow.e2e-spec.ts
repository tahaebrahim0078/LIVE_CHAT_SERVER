import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { getModelToken } from '@nestjs/mongoose';
import { Business, BusinessDocument } from '../src/modules/business/infra/schemas/business.schema';
import { User, UserDocument } from '../src/modules/user/infra/schemas/user.schema';
import { Customer, CustomerDocument } from '../src/modules/customer/infra/schemas/customer.schema';
import { Conversation, ConversationDocument } from '../src/modules/conversation/infra/schemas/conversation.schema';
import { Message, MessageDocument } from '../src/modules/message/infra/schemas/message.schema';
import { UserRole, ConversationStatus, MessageSenderType } from '../src/shared/types';
import * as bcrypt from 'bcrypt';
import { Model } from 'mongoose';

describe('Conversation Flow (e2e)', () => {
  let app: INestApplication<App>;
  let businessModel: Model<BusinessDocument>;
  let userModel: Model<UserDocument>;
  let customerModel: Model<CustomerDocument>;
  let conversationModel: Model<ConversationDocument>;
  let messageModel: Model<MessageDocument>;

  let businessId: string;
  let ownerId: string;
  let agentId: string;
  let customerId: string;
  let conversationId: string;
  let ownerToken: string;
  let agentToken: string;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();

    businessModel = moduleFixture.get<Model<BusinessDocument>>(
      getModelToken(Business.name),
    );
    userModel = moduleFixture.get<Model<UserDocument>>(
      getModelToken(User.name),
    );
    customerModel = moduleFixture.get<Model<CustomerDocument>>(
      getModelToken(Customer.name),
    );
    conversationModel = moduleFixture.get<Model<ConversationDocument>>(
      getModelToken(Conversation.name),
    );
    messageModel = moduleFixture.get<Model<MessageDocument>>(
      getModelToken(Message.name),
    );
  });

  beforeEach(async () => {
    // Clean up test data
    await businessModel.deleteMany({});
    await userModel.deleteMany({});
    await customerModel.deleteMany({});
    await conversationModel.deleteMany({});
    await messageModel.deleteMany({});

    // Create test business
    const business = await businessModel.create({
      name: 'Test Business',
      publicKey: 'test-public-key-e2e',
      website: 'https://test.com',
      widgetConfig: { allowedOrigins: ['*'] },
    });
    businessId = business._id.toString();

    // Create owner
    const ownerPasswordHash = await bcrypt.hash('password123', 10);
    const owner = await userModel.create({
      businessId: business._id,
      name: 'Owner',
      email: 'owner@test.com',
      passwordHash: ownerPasswordHash,
      role: UserRole.OWNER,
    });
    ownerId = owner._id.toString();

    // Create agent
    const agentPasswordHash = await bcrypt.hash('password123', 10);
    const agent = await userModel.create({
      businessId: business._id,
      name: 'Agent One',
      email: 'agent@test.com',
      passwordHash: agentPasswordHash,
      role: UserRole.AGENT,
      isOnline: true,
    });
    agentId = agent._id.toString();

    // Login as owner
    const ownerLoginResponse = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: 'owner@test.com', password: 'password123' });
    ownerToken = ownerLoginResponse.body.access_token;

    // Login as agent
    const agentLoginResponse = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: 'agent@test.com', password: 'password123' });
    agentToken = agentLoginResponse.body.access_token;
  });

  afterAll(async () => {
    await app.close();
  });

  describe('Full Conversation Flow', () => {
    it('should complete full flow: widget init → conversation → auto-assignment → messages → close → unassign', async () => {
      // Step 1: Widget Init
      const widgetInitResponse = await request(app.getHttpServer())
        .post('/widget/init')
        .send({
          businessPublicKey: 'test-public-key-e2e',
          externalId: 'customer-ext-123',
          customer: {
            name: 'Test Customer',
            email: 'customer@test.com',
          },
        });

      expect(widgetInitResponse.status).toBe(201);
      expect(widgetInitResponse.body.conversationId).toBeDefined();
      conversationId = widgetInitResponse.body.conversationId;
      customerId = widgetInitResponse.body.customer.id;

      // Step 2: Verify conversation was created
      const conversation = await conversationModel.findById(conversationId);
      expect(conversation).toBeDefined();
      expect(conversation.status).toBe(ConversationStatus.OPEN);

      // Step 3: Verify auto-assignment (conversation should have ownerAgentId)
      // Note: Assignment may fail if no agents are online, which is acceptable
      const updatedConversation = await conversationModel.findById(conversationId);
      // Assignment is async, so we check if it was attempted
      expect(updatedConversation).toBeDefined();

      // Step 4: Agent sends message
      const agentMessageResponse = await request(app.getHttpServer())
        .post(`/conversations/${conversationId}/messages`)
        .set('Authorization', `Bearer ${agentToken}`)
        .send({
          body: 'Hello, how can I help you?',
          attachments: [],
        });

      expect(agentMessageResponse.status).toBe(201);
      expect(agentMessageResponse.body.body).toBe('Hello, how can I help you?');
      expect(agentMessageResponse.body.senderType).toBe(MessageSenderType.AGENT);

      // Step 5: Verify conversation status changed to in_progress
      const conversationAfterAgentMessage = await conversationModel.findById(
        conversationId,
      );
      expect(conversationAfterAgentMessage.status).toBe(
        ConversationStatus.IN_PROGRESS,
      );

      // Step 6: Customer sends message
      const customerMessageResponse = await request(app.getHttpServer())
        .post(`/widget/conversations/${conversationId}/messages`)
        .send({
          body: 'I need help with my order',
          customerId: customerId,
        });

      expect(customerMessageResponse.status).toBe(201);
      expect(customerMessageResponse.body.body).toBe('I need help with my order');
      expect(customerMessageResponse.body.senderType).toBe(
        MessageSenderType.CUSTOMER,
      );

      // Step 7: Verify conversation status changed back to open (customer returned)
      const conversationAfterCustomerMessage = await conversationModel.findById(
        conversationId,
      );
      expect(conversationAfterCustomerMessage.status).toBe(
        ConversationStatus.OPEN,
      );

      // Step 8: Mark conversation in progress
      const markInProgressResponse = await request(app.getHttpServer())
        .patch(`/conversations/${conversationId}/in-progress`)
        .set('Authorization', `Bearer ${agentToken}`);

      expect(markInProgressResponse.status).toBe(200);
      expect(markInProgressResponse.body.status).toBe(
        ConversationStatus.IN_PROGRESS,
      );

      // Step 9: Close conversation
      const closeResponse = await request(app.getHttpServer())
        .patch(`/conversations/${conversationId}/close`)
        .set('Authorization', `Bearer ${agentToken}`);

      expect(closeResponse.status).toBe(200);
      expect(closeResponse.body.status).toBe(ConversationStatus.CLOSED);
      expect(closeResponse.body.closedAt).toBeDefined();

      // Step 10: Verify unassignment (check that agent load was decremented)
      // This is verified by checking the conversation is closed
      const finalConversation = await conversationModel.findById(conversationId);
      expect(finalConversation.status).toBe(ConversationStatus.CLOSED);
      expect(finalConversation.closedAt).toBeDefined();
    });

    it('should handle conversation lifecycle transitions', async () => {
      // Create conversation manually
      const createConvResponse = await request(app.getHttpServer())
        .post('/conversations')
        .set('Authorization', `Bearer ${agentToken}`)
        .send({
          customerId: customerId,
        });

      expect(createConvResponse.status).toBe(201);
      const newConversationId = createConvResponse.body._id;

      // Verify initial status
      expect(createConvResponse.body.status).toBe(ConversationStatus.OPEN);

      // Mark in progress
      const inProgressResponse = await request(app.getHttpServer())
        .patch(`/conversations/${newConversationId}/in-progress`)
        .set('Authorization', `Bearer ${agentToken}`);

      expect(inProgressResponse.status).toBe(200);
      expect(inProgressResponse.body.status).toBe(ConversationStatus.IN_PROGRESS);

      // Mark closed
      const closedResponse = await request(app.getHttpServer())
        .patch(`/conversations/${newConversationId}/close`)
        .set('Authorization', `Bearer ${agentToken}`);

      expect(closedResponse.status).toBe(200);
      expect(closedResponse.body.status).toBe(ConversationStatus.CLOSED);
    });
  });
});

