import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
  Logger,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ConfigService } from '@nestjs/config';
import * as crypto from 'crypto';
import { WhatsAppChannel } from './whatsapp-channel.entity';
import { Workspace } from '../workspaces/workspace.entity';
import { ConnectChannelDto } from './dto/connect-channel.dto';

@Injectable()
export class WhatsAppService {
  private readonly logger = new Logger(WhatsAppService.name);

  constructor(
    @InjectRepository(WhatsAppChannel)
    private channelRepository: Repository<WhatsAppChannel>,

    @InjectRepository(Workspace)
    private workspaceRepository: Repository<Workspace>,

    private configService: ConfigService,
  ) {}

  private get apiVersion(): string {
    return this.configService.get<string>('whatsapp.apiVersion') ?? 'v18.0';
  }

  private get graphUrl(): string {
    return `https://graph.facebook.com/${this.apiVersion}`;
  }

  private get appId(): string {
    return this.configService.get<string>('whatsapp.appId') ?? '';
  }

  private get appSecret(): string {
    return this.configService.get<string>('whatsapp.appSecret') ?? '';
  }

  // ── List Channels ──────────────────────────────────────────────────────

  async findAll(workspaceId: string) {
  return this.channelRepository.find({
    where: { workspaceId },
    order: { createdAt: 'DESC' },
    select: {
      id: true,
      workspaceId: true,
      phoneNumber: true,
      displayName: true,
      wabaId: true,
      phoneNumberId: true,
      status: true,
      webhookVerified: true,
      connectedAt: true,
      tokenExpiresAt: true,
      createdAt: true,
      updatedAt: true,
    },
  });
}

  // ── Connect Channel (Manual Form — for testing) ────────────────────────

  async connect(workspaceId: string, dto: ConnectChannelDto) {
    await this.enforceChannelLimit(workspaceId);

    const existing = await this.channelRepository.findOne({
      where: { workspaceId, phoneNumber: dto.phoneNumber },
    });

    if (existing) {
      throw new BadRequestException('This phone number is already connected');
    }

    const channel = this.channelRepository.create({
      workspaceId,
      phoneNumber: dto.phoneNumber,
      displayName: dto.displayName,
      phoneNumberId: dto.phoneNumberId,
      wabaId: dto.wabaId,
      accessToken: dto.accessToken,
      status: 'connected',
      webhookVerified: false,
      connectedAt: new Date(),
    });

    return this.safeReturn(await this.channelRepository.save(channel));
  }

  // ── Embedded Signup — Exchange Code for Credentials ────────────────────
  // Called after the Facebook popup completes on the frontend.
  // Exchanges the short-lived code for a long-lived access token,
  // then fetches the WABA ID and Phone Number ID from Meta.

  async connectViaEmbeddedSignup(workspaceId: string, code: string) {
    await this.enforceChannelLimit(workspaceId);

    // Step 1 — Exchange code for short-lived user access token
    const tokenRes = await fetch(
      `${this.graphUrl}/oauth/access_token?` +
        new URLSearchParams({
          client_id: this.appId,
          client_secret: this.appSecret,
          code,
        }),
    );

    const tokenData = await tokenRes.json();

    if (!tokenData.access_token) {
      this.logger.error('Embedded Signup token exchange failed', tokenData);
      throw new BadRequestException(
        'Failed to exchange code. The link may have expired — please try connecting again.',
      );
    }

    const shortLivedToken = tokenData.access_token;

    // Step 2 — Exchange short-lived token for long-lived token (60 days)
    const longLivedRes = await fetch(
      `${this.graphUrl}/oauth/access_token?` +
        new URLSearchParams({
          grant_type: 'fb_exchange_token',
          client_id: this.appId,
          client_secret: this.appSecret,
          fb_exchange_token: shortLivedToken,
        }),
    );

    const longLivedData = await longLivedRes.json();

    if (!longLivedData.access_token) {
      this.logger.error('Long-lived token exchange failed', longLivedData);
      throw new BadRequestException('Failed to generate a long-lived token.');
    }

    const longLivedToken = longLivedData.access_token;
    const tokenExpiresIn = longLivedData.expires_in; // seconds

    // Step 3 — Fetch WhatsApp Business Accounts linked to this token
    const wabaRes = await fetch(
      `${this.graphUrl}/me/businesses?fields=whatsapp_business_accounts&access_token=${longLivedToken}`,
    );

    const wabaData = await wabaRes.json();

    const wabaId =
      wabaData?.data?.[0]?.whatsapp_business_accounts?.data?.[0]?.id;

    if (!wabaId) {
      throw new BadRequestException(
        'No WhatsApp Business Account found. Make sure you selected a WhatsApp Business Account during setup.',
      );
    }

    // Step 4 — Fetch phone numbers linked to the WABA
    const phonesRes = await fetch(
      `${this.graphUrl}/${wabaId}/phone_numbers?fields=display_phone_number,verified_name,id&access_token=${longLivedToken}`,
    );

    const phonesData = await phonesRes.json();
    const phone = phonesData?.data?.[0];

    if (!phone) {
      throw new BadRequestException(
        'No phone number found in the WhatsApp Business Account.',
      );
    }

    // Step 5 — Check if this number is already connected
    const existing = await this.channelRepository.findOne({
      where: { workspaceId, phoneNumber: phone.display_phone_number },
    });

    if (existing) {
      throw new BadRequestException(
        'This WhatsApp number is already connected to your workspace.',
      );
    }

    // Step 6 — Calculate token expiry date
    const tokenExpiresAt = tokenExpiresIn
      ? new Date(Date.now() + tokenExpiresIn * 1000)
      : null;

    // Step 7 — Save the channel
    const channel = this.channelRepository.create({
      workspaceId,
      phoneNumber: phone.display_phone_number,
      displayName: phone.verified_name,
      phoneNumberId: phone.id,
      wabaId,
      accessToken: longLivedToken,
      status: 'connected',
      webhookVerified: false,
      connectedAt: new Date(),
    });

    const saved = await this.channelRepository.save(channel);

    this.logger.log(
      `Channel connected via Embedded Signup: workspace=${workspaceId} phone=${phone.display_phone_number}`,
    );

    return {
      ...this.safeReturn(saved),
      tokenExpiresAt,
    };
  }

  // ── Refresh Token ───────────────────────────────────────────────────────
  // Long-lived tokens last 60 days. Call this to extend before expiry.
  // Should be called by a scheduled job every 50 days.

  async refreshToken(channelId: string, workspaceId: string) {
    const channel = await this.channelRepository.findOne({
      where: { id: channelId, workspaceId },
    });

    if (!channel) {
      throw new NotFoundException('Channel not found');
    }

    if (!channel.accessToken) {
      throw new BadRequestException('No access token to refresh');
    }

    const res = await fetch(
      `${this.graphUrl}/oauth/access_token?` +
        new URLSearchParams({
          grant_type: 'fb_exchange_token',
          client_id: this.appId,
          client_secret: this.appSecret,
          fb_exchange_token: channel.accessToken,
        }),
    );

    const data = await res.json();

    if (!data.access_token) {
      this.logger.error(`Token refresh failed for channel ${channelId}`, data);
      throw new BadRequestException(
        'Token refresh failed. The channel may need to be reconnected.',
      );
    }

    const tokenExpiresAt = data.expires_in
      ? new Date(Date.now() + data.expires_in * 1000)
      : null;

    await this.channelRepository.update(channelId, {
      accessToken: data.access_token,
    });

    this.logger.log(`Token refreshed for channel ${channelId}`);

    return {
      message: 'Token refreshed successfully',
      tokenExpiresAt,
    };
  }

  // ── Disconnect Channel ──────────────────────────────────────────────────

  async disconnect(workspaceId: string, channelId: string) {
    const channel = await this.channelRepository.findOne({
      where: { id: channelId, workspaceId },
    });

    if (!channel) {
      throw new NotFoundException('Channel not found');
    }

    await this.channelRepository.update(channelId, {
      status: 'disconnected',
      accessToken: undefined,
    });

    return { message: 'Channel disconnected successfully' };
  }

  // ── Get Active Channel for Workspace ───────────────────────────────────

  async getActiveChannel(workspaceId: string): Promise<WhatsAppChannel | null> {
    return this.channelRepository.findOne({
      where: { workspaceId, status: 'connected' },
    });
  }

  // ── Send Message via Meta Cloud API ────────────────────────────────────

  async sendMessage(params: {
    to: string;
    body: string;
    phoneNumberId: string;
    accessToken: string;
  }): Promise<{ waMessageId: string }> {
    const url = `${this.graphUrl}/${params.phoneNumberId}/messages`;

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${params.accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to: params.to,
        type: 'text',
        text: { body: params.body },
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      this.logger.error('Failed to send WhatsApp message', data);
      throw new BadRequestException(
        data.error?.message ?? 'Failed to send WhatsApp message',
      );
    }

    return { waMessageId: data.messages?.[0]?.id ?? '' };
  }

  // ── Verify Webhook Signature ────────────────────────────────────────────

  verifyWebhookSignature(rawBody: string, signature: string): boolean {
    if (!this.appSecret) return true; // dev mode — skip verification

    const expected =
      'sha256=' +
      crypto
        .createHmac('sha256', this.appSecret)
        .update(rawBody)
        .digest('hex');

    return signature === expected;
  }

  // ── Verify Webhook Subscription ─────────────────────────────────────────

  verifyWebhookSubscription(mode: string, token: string): boolean {
    const verifyToken = this.configService.get<string>(
      'whatsapp.webhookVerifyToken',
    );
    return mode === 'subscribe' && token === verifyToken;
  }

  // ── Private Helpers ─────────────────────────────────────────────────────

  private async enforceChannelLimit(workspaceId: string) {
    const workspace = await this.workspaceRepository.findOne({
      where: { id: workspaceId },
    });

    if (!workspace) throw new NotFoundException('Workspace not found');

    const connectedCount = await this.channelRepository.count({
      where: { workspaceId, status: 'connected' },
    });

    if (connectedCount >= workspace.channelsTotal) {
      throw new ForbiddenException(
        `Channel limit reached. Your plan allows ${workspace.channelsTotal} channel(s). Upgrade to connect more.`,
      );
    }
  }

  // Strip accessToken from any object before returning to frontend
  private safeReturn(channel: WhatsAppChannel) {
    const { accessToken, ...safe } = channel as any;
    return safe;
  }
}