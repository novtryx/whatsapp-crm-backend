import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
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
  constructor(
    @InjectRepository(WhatsAppChannel)
    private channelRepository: Repository<WhatsAppChannel>,

    @InjectRepository(Workspace)
    private workspaceRepository: Repository<Workspace>,

    private configService: ConfigService,
  ) {}

  // ── List Channels ──────────────────────────────────────────────────────

  async findAll(workspaceId: string) {
    return this.channelRepository.find({
      where: { workspaceId },
      order: { createdAt: 'DESC' },
    });
  }

  // ── Connect a Channel ──────────────────────────────────────────────────
  // For now this is a direct connect using credentials from Meta's "Try it out"
  // test number. Production flow (Embedded Signup / QR) comes later.

  async connect(workspaceId: string, dto: ConnectChannelDto) {
    const workspace = await this.workspaceRepository.findOne({
      where: { id: workspaceId },
    });

    if (!workspace) {
      throw new NotFoundException('Workspace not found');
    }

    const connectedCount = await this.channelRepository.count({
      where: { workspaceId, status: 'connected' },
    });

    if (connectedCount >= workspace.channelsTotal) {
      throw new ForbiddenException(
        `Channel limit reached. Your plan allows ${workspace.channelsTotal} channel(s).`,
      );
    }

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

    return this.channelRepository.save(channel);
  }

  // ── Disconnect a Channel ────────────────────────────────────────────────

  async disconnect(workspaceId: string, channelId: string) {
    const channel = await this.channelRepository.findOne({
      where: { id: channelId, workspaceId },
    });

    if (!channel) {
      throw new NotFoundException('Channel not found');
    }

    await this.channelRepository.update(channelId, {
      status: 'disconnected',
    });

    return { message: 'Channel disconnected successfully' };
  }

  // ── Get the Active Channel for a Workspace ──────────────────────────────
  // Used internally when sending outbound messages.

  async getActiveChannel(workspaceId: string): Promise<WhatsAppChannel | null> {
    return this.channelRepository.findOne({
      where: { workspaceId, status: 'connected' },
    });
  }

  // ── Send a Message via Meta Cloud API ───────────────────────────────────

  async sendMessage(params: {
    to: string;
    body: string;
    phoneNumberId: string;
    accessToken: string;
  }): Promise<{ waMessageId: string }> {
    const apiVersion = this.configService.get<string>('whatsapp.apiVersion');
    const url = `https://graph.facebook.com/${apiVersion}/${params.phoneNumberId}/messages`;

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
      throw new BadRequestException(
        data.error?.message ?? 'Failed to send WhatsApp message',
      );
    }

    return { waMessageId: data.messages?.[0]?.id ?? '' };
  }

  // ── Verify Webhook Signature ─────────────────────────────────────────────

  verifyWebhookSignature(rawBody: string, signature: string): boolean {
    const appSecret = this.configService.get<string>('whatsapp.appSecret');

    if (!appSecret) {
      // No app secret configured (dev mode) — skip verification
      return true;
    }

    const expectedSignature =
      'sha256=' +
      crypto.createHmac('sha256', appSecret).update(rawBody).digest('hex');

    return signature === expectedSignature;
  }

  // ── Verify Webhook Subscription (GET request from Meta) ─────────────────

  verifyWebhookSubscription(mode: string, token: string): boolean {
    const verifyToken = this.configService.get<string>(
      'whatsapp.webhookVerifyToken',
    );

    return mode === 'subscribe' && token === verifyToken;
  }
}