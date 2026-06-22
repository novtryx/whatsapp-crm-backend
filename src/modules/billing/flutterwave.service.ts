import { Injectable, BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

interface FlutterwaveInitResponse {
  status: string; // 'success' | 'error'
  message: string;
  data: {
    link: string; // hosted checkout URL
  };
}

interface FlutterwaveVerifyResponse {
  status: string;
  message: string;
  data: {
    status: string; // 'successful' | 'failed'
    tx_ref: string;
    flw_ref: string;
    amount: number;
    currency: string;
    customer: { email: string };
    card?: { last_4digits: string };
    meta: Record<string, any>;
  };
}

@Injectable()
export class FlutterwaveService {
  private readonly baseUrl = 'https://api.flutterwave.com/v3';

  constructor(private configService: ConfigService) {}

  private get secretKey(): string {
    const key = this.configService.get<string>('FLUTTERWAVE_SECRET_KEY');
    if (!key) {
      throw new BadRequestException('Flutterwave is not configured');
    }
    return key;
  }

  // ── Initialize Payment ──────────────────────────────────────────────────
  // Returns a hosted checkout URL the frontend redirects to.

  async initializePayment(params: {
    email: string;
    amountNgn: number; // Flutterwave expects amount in main currency unit, not kobo
    txRef: string;
    redirectUrl: string;
    metadata: Record<string, any>;
  }): Promise<string> {
    const response = await fetch(`${this.baseUrl}/payments`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.secretKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        tx_ref: params.txRef,
        amount: params.amountNgn,
        currency: 'NGN',
        redirect_url: params.redirectUrl,
        customer: { email: params.email },
        payment_options: 'card',
        meta: params.metadata,
      }),
    });

    const data = (await response.json()) as FlutterwaveInitResponse;

    if (data.status !== 'success') {
      throw new BadRequestException(
        data.message || 'Failed to initialize Flutterwave payment',
      );
    }

    return data.data.link;
  }

  // ── Verify Transaction ──────────────────────────────────────────────────

  async verifyTransaction(transactionId: string): Promise<FlutterwaveVerifyResponse['data']> {
    const response = await fetch(
      `${this.baseUrl}/transactions/${transactionId}/verify`,
      {
        headers: { Authorization: `Bearer ${this.secretKey}` },
      },
    );

    const data = (await response.json()) as FlutterwaveVerifyResponse;

    if (data.status !== 'success') {
      throw new BadRequestException(
        data.message || 'Failed to verify Flutterwave transaction',
      );
    }

    return data.data;
  }

  // ── Verify Webhook Hash ─────────────────────────────────────────────────
  // Flutterwave uses a static secret hash, not HMAC signing.

  verifyWebhookHash(receivedHash: string): boolean {
    const expectedHash = this.configService.get<string>(
      'FLUTTERWAVE_WEBHOOK_HASH',
    );
    return receivedHash === expectedHash;
  }
}