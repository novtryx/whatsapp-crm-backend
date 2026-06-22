import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BillingController } from './billing.controller';
import { BillingService } from './billing.service';
import { PaystackService } from './paystack.service';
import { FlutterwaveService } from './flutterwave.service';
import { Subscription } from './subscription.entity';
import { PaymentTransaction } from './payment-transaction.entity';
import { Workspace } from '../workspaces/workspace.entity';
import { User } from '../users/user.entity';
import { Plan } from './plan.entity';


@Module({
  imports: [
    TypeOrmModule.forFeature([
      Subscription,
      PaymentTransaction,
      Workspace,
      User,
      Plan,
    ]),
  ],
  controllers: [BillingController],
  providers: [BillingService, PaystackService, FlutterwaveService],
  exports: [BillingService],
})
export class BillingModule {}