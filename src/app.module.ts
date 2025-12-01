import { Module, MiddlewareConsumer, NestModule } from '@nestjs/common';
import { APP_FILTER, APP_INTERCEPTOR, APP_GUARD } from '@nestjs/core';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { ScheduleModule } from '@nestjs/schedule';
import { ConfigModule } from './config/config.module';
import { DatabaseModule } from './core/infra/database/mongoose.module';
import { RedisModule } from './core/infra/redis/redis.module';
import { LoggingInterceptor } from './core/middlewares/logging.interceptor';
import { GlobalExceptionFilter } from './core/middlewares/exception.filter';
import { SanitizeMiddleware } from './core/middlewares/sanitize.middleware';
import { CorsMiddleware } from './core/middlewares/cors.middleware';
import { throttlerConfig } from './core/config/throttler.config';
import { AuthModule } from './modules/auth/auth.module';
import { BusinessModule } from './modules/business/business.module';
import { UserModule } from './modules/user/user.module';
import { CustomerModule } from './modules/customer/customer.module';
import { ConversationModule } from './modules/conversation/conversation.module';
import { MessageModule } from './modules/message/message.module';
import { AnalyticsModule } from './modules/analytics/analytics.module';
import { NotesModule } from './modules/notes/notes.module';
import { AssignmentModule } from './modules/assignment/assignment.module';
import { WidgetModule } from './modules/widget/widget.module';
import { WebSocketModule } from './core/infra/websocket/websocket.module';
import { AppController } from './app.controller';

@Module({
  controllers: [AppController],
  imports: [
    ConfigModule,
    DatabaseModule,
    RedisModule,
    ScheduleModule.forRoot(),
    ThrottlerModule.forRoot([throttlerConfig]),
    AuthModule,
    BusinessModule,
    UserModule,
    CustomerModule,
    ConversationModule,
    MessageModule,
    AnalyticsModule,
    NotesModule,
    AssignmentModule,
    WidgetModule,
    WebSocketModule,
  ],
  providers: [
    {
      provide: APP_INTERCEPTOR,
      useClass: LoggingInterceptor,
    },
    {
      provide: APP_FILTER,
      useClass: GlobalExceptionFilter,
    },
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(SanitizeMiddleware).forRoutes('*');
    // Apply CORS middleware globally for per-business validation
    // Global CORS headers are still handled in main.ts
    consumer.apply(CorsMiddleware).forRoutes('*');
  }
}
