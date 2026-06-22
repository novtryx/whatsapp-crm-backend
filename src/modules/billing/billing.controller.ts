import {
  Controller,
  Get,
  Post,
  Body,
  Query,
  Headers,
  Req,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiExcludeEndpoint } from '@nestjs/swagger';
import type { Request } from 'express';
import { BillingService } from './billing.service';
import { InitiatePaymentDto } from './dto/initiate-payment.dto';
import { PaginationDto } from '../../common/dto/pagination.dto';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { JwtPayload } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { Public } from '../../common/decorators/public.decorator';

@ApiTags('Billing')
@Controller('billing')
export class BillingController {
  constructor(private readonly billingService: BillingService) {}

  // ── Get Current Subscription ───────────────────────────────────────────
@Public()
@Get('plans')
@ApiOperation({ summary: 'Get all active pricing plans for the public pricing page' })
async getPlans() {
  return this.billingService.getPlans();
}


  @Get('subscription')
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Get current plan and usage meters' })
  async getSubscription(@CurrentUser() user: JwtPayload) {
    return this.billingService.getSubscription(user.workspaceId);
  }

  // ── Initiate Payment ────────────────────────────────────────────────────

  @Post('initiate')
  @Roles('admin')
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Create a Paystack or Flutterwave checkout session' })
  async initiate(
    @CurrentUser() user: JwtPayload,
    @Body() dto: InitiatePaymentDto,
  ) {
    return this.billingService.initiate(user.workspaceId, user.sub, dto);
  }

  // ── Paystack Webhook ────────────────────────────────────────────────────

  @Public()
  @Post('webhook/paystack')
  @HttpCode(HttpStatus.OK)
  @ApiExcludeEndpoint() // hide from Swagger — called only by Paystack
  async paystackWebhook(
    @Req() req: Request,
    @Headers('x-paystack-signature') signature: string,
  ) {
    const rawBody = (req as any).rawBody?.toString('utf8') ?? '';
    return this.billingService.handlePaystackWebhook(rawBody, signature);
  }

  // ── Flutterwave Webhook ─────────────────────────────────────────────────

  @Public()
  @Post('webhook/flutterwave')
  @HttpCode(HttpStatus.OK)
  @ApiExcludeEndpoint() // hide from Swagger — called only by Flutterwave
  async flutterwaveWebhook(
    @Body() body: any,
    @Headers('verif-hash') verifHash: string,
  ) {
    return this.billingService.handleFlutterwaveWebhook(body, verifHash);
  }

  // ── Transaction History ─────────────────────────────────────────────────

  @Get('transactions')
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Get payment transaction history' })
  async getTransactions(
    @CurrentUser() user: JwtPayload,
    @Query() pagination: PaginationDto,
  ) {
    return this.billingService.getTransactions(user.workspaceId, pagination);
  }

  // ── Cancel Subscription ─────────────────────────────────────────────────

  @Post('cancel')
  @Roles('admin')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Cancel the active subscription' })
  async cancel(@CurrentUser() user: JwtPayload) {
    return this.billingService.cancel(user.workspaceId);
  }
}