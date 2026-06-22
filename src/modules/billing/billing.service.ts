import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as crypto from 'crypto';
import { ConfigService } from '@nestjs/config';
import { Subscription } from './subscription.entity';
import { PaymentTransaction } from './payment-transaction.entity';
import { Workspace } from '../workspaces/workspace.entity';
import { User } from '../users/user.entity';
import { PaystackService } from './paystack.service';
import { FlutterwaveService } from './flutterwave.service';
import { InitiatePaymentDto } from './dto/initiate-payment.dto';
import { getPlanAmount, BILLING_PLANS } from './billing-plans.config';
import { PaginationDto, paginate } from '../../common/dto/pagination.dto';
import { Plan } from './plan.entity';


@Injectable()
export class BillingService {
 constructor(
  @InjectRepository(Subscription)
  private subscriptionRepository: Repository<Subscription>,

  @InjectRepository(PaymentTransaction)
  private transactionRepository: Repository<PaymentTransaction>,

  @InjectRepository(Workspace)
  private workspaceRepository: Repository<Workspace>,

  @InjectRepository(User)
  private userRepository: Repository<User>,

  @InjectRepository(Plan)
  private planRepository: Repository<Plan>,

  private paystackService: PaystackService,
  private flutterwaveService: FlutterwaveService,
  private configService: ConfigService,
) {}
  // ── Get Current Subscription ───────────────────────────────────────────

  async getSubscription(workspaceId: string) {
    const subscription = await this.subscriptionRepository.findOne({
      where: { workspaceId },
    });

    const workspace = await this.workspaceRepository.findOne({
      where: { id: workspaceId },
    });

    if (!workspace) {
      throw new NotFoundException('Workspace not found');
    }

    const activeSeats = await this.userRepository.count({
      where: { workspaceId, isActive: true },
    });

    return {
      subscription: subscription ?? null,
      usage: {
        seatsUsed: activeSeats,
        seatsTotal: workspace.seatsTotal,
        channelsUsed: 0, // populated when WhatsApp module tracks connected channels
        channelsTotal: workspace.channelsTotal,
      },
    };
  }

  async getPlans() {
  return this.planRepository.find({
    where: { isActive: true },
    order: { displayOrder: 'ASC' },
  });
}
  // ── Initiate Payment ────────────────────────────────────────────────────

  async initiate(
    workspaceId: string,
    userId: string,
    dto: InitiatePaymentDto,
  ) {
    const workspace = await this.workspaceRepository.findOne({
      where: { id: workspaceId },
    });

    if (!workspace) {
      throw new NotFoundException('Workspace not found');
    }

    const user = await this.userRepository.findOne({
      where: { id: userId },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    const amountKobo = getPlanAmount(dto.plan, dto.billingFrequency);
    const reference = `pp_${crypto.randomBytes(12).toString('hex')}`;
    const frontendUrl = this.configService.get<string>('FRONTEND_URL');

    // Record a pending transaction up front
    const transaction = this.transactionRepository.create({
      workspaceId,
      provider: dto.provider,
      providerRef: reference,
      amountKobo,
      currency: 'NGN',
      status: 'pending',
      metadata: {
        plan: dto.plan,
        billingFrequency: dto.billingFrequency,
        initiatedBy: userId,
      },
    });

    await this.transactionRepository.save(transaction);

    if (dto.provider === 'paystack') {
      const result = await this.paystackService.initializeTransaction({
        email: user.email,
        amountKobo,
        reference,
        callbackUrl: `${frontendUrl}/onboarding/billing?reference=${reference}`,
        metadata: {
          workspaceId,
          plan: dto.plan,
          billingFrequency: dto.billingFrequency,
        },
      });

      return { checkoutUrl: result.authorization_url, reference };
    }

    if (dto.provider === 'flutterwave') {
      const amountNgn = amountKobo / 100; // Flutterwave uses main currency unit

      const checkoutUrl = await this.flutterwaveService.initializePayment({
        email: user.email,
        amountNgn,
        txRef: reference,
        redirectUrl: `${frontendUrl}/onboarding/billing?reference=${reference}`,
        metadata: {
          workspaceId,
          plan: dto.plan,
          billingFrequency: dto.billingFrequency,
        },
      });

      return { checkoutUrl, reference };
    }

    throw new BadRequestException('Unsupported payment provider');
  }

  // ── Activate Workspace After Successful Payment ────────────────────────

  private async activateWorkspace(
    workspaceId: string,
    transaction: PaymentTransaction,
  ) {
    const metadata = transaction.metadata ?? {};
    const plan = metadata.plan as 'starter' | 'growth';
    const billingFrequency = metadata.billingFrequency as 'monthly' | 'annual';

    const planConfig = BILLING_PLANS[plan];

    const periodStart = new Date();
    const periodEnd = new Date();
    if (billingFrequency === 'monthly') {
      periodEnd.setMonth(periodEnd.getMonth() + 1);
    } else {
      periodEnd.setFullYear(periodEnd.getFullYear() + 1);
    }

    let subscription = await this.subscriptionRepository.findOne({
      where: { workspaceId },
    });

    if (subscription) {
      await this.subscriptionRepository.update(subscription.id, {
        plan,
        billingFrequency,
        status: 'active',
        amountKobo: transaction.amountKobo,
        provider: transaction.provider,
        currentPeriodStart: periodStart,
        currentPeriodEnd: periodEnd,
      });
    } else {
      subscription = this.subscriptionRepository.create({
        workspaceId,
        plan,
        billingFrequency,
        status: 'active',
        amountKobo: transaction.amountKobo,
        currency: 'NGN',
        provider: transaction.provider,
        currentPeriodStart: periodStart,
        currentPeriodEnd: periodEnd,
      });
      await this.subscriptionRepository.save(subscription);
    }

    await this.workspaceRepository.update(workspaceId, {
      isActive: true,
      plan,
      billingFrequency,
      seatsTotal: planConfig.seatsTotal,
      channelsTotal: planConfig.channelsTotal,
    });

    await this.transactionRepository.update(transaction.id, {
      subscriptionId: subscription.id,
      status: 'successful',
      paidAt: new Date(),
    });
  }

  // ── Paystack Webhook ────────────────────────────────────────────────────

  async handlePaystackWebhook(rawBody: string, signature: string) {
    const isValid = this.paystackService.verifyWebhookSignature(
      rawBody,
      signature,
    );

    if (!isValid) {
      throw new BadRequestException('Invalid Paystack webhook signature');
    }

    const event = JSON.parse(rawBody);

    if (event.event !== 'charge.success') {
      return { received: true };
    }

    const reference = event.data.reference;

    const transaction = await this.transactionRepository.findOne({
      where: { providerRef: reference },
    });

    if (!transaction) {
      throw new NotFoundException('Transaction not found');
    }

    if (transaction.status === 'successful') {
      return { received: true }; // already processed — idempotency
    }

    await this.activateWorkspace(transaction.workspaceId, transaction);

    return { received: true };
  }

  // ── Flutterwave Webhook ─────────────────────────────────────────────────

  async handleFlutterwaveWebhook(body: any, receivedHash: string) {
    const isValid = this.flutterwaveService.verifyWebhookHash(receivedHash);

    if (!isValid) {
      throw new BadRequestException('Invalid Flutterwave webhook hash');
    }

    if (body.event !== 'charge.completed' || body.data.status !== 'successful') {
      return { received: true };
    }

    const reference = body.data.tx_ref;

    const transaction = await this.transactionRepository.findOne({
      where: { providerRef: reference },
    });

    if (!transaction) {
      throw new NotFoundException('Transaction not found');
    }

    if (transaction.status === 'successful') {
      return { received: true }; // already processed — idempotency
    }

    await this.activateWorkspace(transaction.workspaceId, transaction);

    return { received: true };
  }

  // ── Transaction History ─────────────────────────────────────────────────

  async getTransactions(workspaceId: string, pagination: PaginationDto) {
    const [items, total] = await this.transactionRepository.findAndCount({
      where: { workspaceId },
      order: { createdAt: 'DESC' },
      take: pagination.limit,
      skip: pagination.skip,
    });

    return paginate(items, total, pagination);
  }

  // ── Cancel Subscription ─────────────────────────────────────────────────

  async cancel(workspaceId: string) {
    const subscription = await this.subscriptionRepository.findOne({
      where: { workspaceId },
    });

    if (!subscription) {
      throw new NotFoundException('No active subscription found');
    }

    if (subscription.status === 'cancelled') {
      throw new ConflictException('Subscription is already cancelled');
    }

    await this.subscriptionRepository.update(subscription.id, {
      status: 'cancelled',
      cancelledAt: new Date(),
    });

    return { message: 'Subscription cancelled. Access continues until the end of the current billing period.' };
  }
}