import { Injectable, BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as crypto from 'crypto';

interface PaystackInitResponse {
  status: boolean;
  message: string;
  data: {
    authorization_url: string;
    access_code: string;
    reference: string;
  };
}

interface PaystackVerifyResponse {
  status: boolean;
  message: string;
  data: {
    status: string; // 'success' | 'failed' | 'abandoned'
    reference: string;
    amount: number;
    currency: string;
    paid_at: string;
    customer: { email: string };
    authorization: {
      authorization_code: string;
      last4: string;
      exp_month: string;
      exp_year: string;
    };
    metadata: Record<string, any>;
  };
}

@Injectable()
export class PaystackService {
  private readonly baseUrl = 'https://api.paystack.co';

  constructor(private configService: ConfigService) {}

  private get secretKey(): string {
    const key = this.configService.get<string>('PAYSTACK_SECRET_KEY');
    if (!key) {
      throw new BadRequestException('Paystack is not configured');
    }
    return key;
  }

  // ── Initialize Transaction ────────────────────────────────────────────
  // Returns a hosted checkout URL the frontend redirects to.

  async initializeTransaction(params: {
    email: string;
    amountKobo: number;
    reference: string;
    callbackUrl: string;
    metadata: Record<string, any>;
  }): Promise<PaystackInitResponse['data']> {
    const response = await fetch(`${this.baseUrl}/transaction/initialize`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.secretKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        email: params.email,
        amount: params.amountKobo, // Paystack expects kobo already
        reference: params.reference,
        callback_url: params.callbackUrl,
        metadata: params.metadata,
        channels: ['card'], // card only — needed for recurring billing
      }),
    });

    const data = (await response.json()) as PaystackInitResponse;

    if (!data.status) {
      throw new BadRequestException(
        data.message || 'Failed to initialize Paystack transaction',
      );
    }

    return data.data;
  }

  // ── Verify Transaction ─────────────────────────────────────────────────

  async verifyTransaction(reference: string): Promise<PaystackVerifyResponse['data']> {
    const response = await fetch(
      `${this.baseUrl}/transaction/verify/${reference}`,
      {
        headers: { Authorization: `Bearer ${this.secretKey}` },
      },
    );

    const data = (await response.json()) as PaystackVerifyResponse;

    if (!data.status) {
      throw new BadRequestException(
        data.message || 'Failed to verify Paystack transaction',
      );
    }

    return data.data;
  }

  // ── Charge Saved Authorization (recurring billing) ────────────────────

  async chargeAuthorization(params: {
    email: string;
    amountKobo: number;
    authorizationCode: string;
    reference: string;
    metadata: Record<string, any>;
  }) {
    const response = await fetch(`${this.baseUrl}/transaction/charge_authorization`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.secretKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        email: params.email,
        amount: params.amountKobo,
        authorization_code: params.authorizationCode,
        reference: params.reference,
        metadata: params.metadata,
      }),
    });

    const data = await response.json();

    if (!data.status) {
      throw new BadRequestException(
        data.message || 'Failed to charge saved card',
      );
    }

    return data.data;
  }

  // ── Verify Webhook Signature ───────────────────────────────────────────

  verifyWebhookSignature(rawBody: string, signature: string): boolean {
    const hash = crypto
      .createHmac('sha512', this.secretKey)
      .update(rawBody)
      .digest('hex');

    return hash === signature;
  }
}