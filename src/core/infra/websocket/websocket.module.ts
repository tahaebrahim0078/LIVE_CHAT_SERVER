import { Module, forwardRef } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { DashboardGateway, WidgetGateway } from './events.gateway';
import { BusinessModule } from '../../../modules/business/business.module';
import { CustomerModule } from '../../../modules/customer/customer.module';
import { ConversationModule } from '../../../modules/conversation/conversation.module';
import { MessageModule } from '../../../modules/message/message.module';

@Module({
  imports: [
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        secret: configService.getOrThrow<string>('jwt.secret'),
      }),
    }),
    forwardRef(() => BusinessModule),
    forwardRef(() => CustomerModule),
    forwardRef(() => ConversationModule),
    forwardRef(() => MessageModule),
  ],
  providers: [DashboardGateway, WidgetGateway],
  exports: [DashboardGateway, WidgetGateway],
})
export class WebSocketModule {}
