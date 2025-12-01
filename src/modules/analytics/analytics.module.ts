import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import {
  Conversation,
  ConversationSchema,
} from '../conversation/infra/schemas/conversation.schema';
import {
  Message,
  MessageSchema,
} from '../message/infra/schemas/message.schema';
import {
  AnalyticsEvent,
  AnalyticsEventSchema,
} from './infra/schemas/analytics-event.schema';
import {
  AnalyticsMetrics,
  AnalyticsMetricsSchema,
} from './infra/schemas/analytics-metrics.schema';
import { AnalyticsService } from './analytics.service';
import { AnalyticsController } from './analytics.controller';
import { AnalyticsAggregationCron } from './analytics-aggregation.cron';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Conversation.name, schema: ConversationSchema },
      { name: Message.name, schema: MessageSchema },
      { name: AnalyticsEvent.name, schema: AnalyticsEventSchema },
      { name: AnalyticsMetrics.name, schema: AnalyticsMetricsSchema },
    ]),
  ],
  controllers: [AnalyticsController],
  providers: [AnalyticsService, AnalyticsAggregationCron],
  exports: [AnalyticsService],
})
export class AnalyticsModule {}
