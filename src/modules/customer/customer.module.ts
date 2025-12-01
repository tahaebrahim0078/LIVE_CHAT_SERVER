import { Module, forwardRef } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { Customer, CustomerSchema } from './infra/schemas/customer.schema';
import { CustomerService } from './customer.service';
import { CustomerController } from './customer.controller';
import { BusinessModule } from '../business/business.module';
import { ConversationModule } from '../conversation/conversation.module';
import { AssignmentModule } from '../assignment/assignment.module';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Customer.name, schema: CustomerSchema },
    ]),
    BusinessModule,
    ConversationModule,
    forwardRef(() => AssignmentModule),
  ],
  controllers: [CustomerController],
  providers: [CustomerService],
  exports: [CustomerService],
})
export class CustomerModule {}
