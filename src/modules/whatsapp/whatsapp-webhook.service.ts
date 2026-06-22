import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Lead } from '../leads/lead.entity';
import { Conversation } from '../conversations/conversation.entity';
import { Message } from '../conversations/message.entity';
import { WhatsAppChannel } from './whatsapp-channel.entity';
import { InboxGateway } from '../../gateway/inbox.gateway';

interface WhatsAppWebhookPayload {
  entry: Array<{
    changes: Array<{
      value: {
        metadata: { phone_number_id: string };
        contacts?: Array<{ profile: { name: string }; wa_id: string }>;
        messages?: Array<{
          from: string;
          id: string;
          timestamp: string;
          type: string;
          text?: { body: string };
        }>;
        statuses?: Array<{
          id: string;
          status: string;
          recipient_id: string;
        }>;
      };
      field: string;
    }>;
  }>;
}

@Injectable()
export class WhatsAppWebhookService {
  private readonly logger = new Logger(WhatsAppWebhookService.name);

  constructor(
    @InjectRepository(Lead)
    private leadRepository: Repository<Lead>,

    @InjectRepository(Conversation)
    private conversationRepository: Repository<Conversation>,

    @InjectRepository(Message)
    private messageRepository: Repository<Message>,

    @InjectRepository(WhatsAppChannel)
    private channelRepository: Repository<WhatsAppChannel>,

    private inboxGateway: InboxGateway,
  ) {}

  // ── Main Entry Point ──────────────────────────────────────────────────

  async processWebhook(payload: WhatsAppWebhookPayload) {
    for (const entry of payload.entry ?? []) {
      for (const change of entry.changes ?? []) {
        if (change.field !== 'messages') continue;

        const { value } = change;

        if (value.messages) {
          for (const message of value.messages) {
            await this.handleInboundMessage(
              value.metadata.phone_number_id,
              message,
              value.contacts?.[0]?.profile?.name ?? message.from,
            );
          }
        }

        if (value.statuses) {
          for (const status of value.statuses) {
            await this.handleStatusUpdate(status.id, status.status);
          }
        }
      }
    }
  }

  // ── Handle Inbound Message ────────────────────────────────────────────

  private async handleInboundMessage(
    phoneNumberId: string,
    message: NonNullable<WhatsAppWebhookPayload['entry'][0]['changes'][0]['value']['messages']>[0],
    contactName: string,
  ) {
    // Step 1 — find the workspace's channel by phone_number_id
    const channel = await this.channelRepository.findOne({
      where: { phoneNumberId, status: 'connected' },
    });

    if (!channel) {
      this.logger.warn(`No connected channel found for phone_number_id ${phoneNumberId}`);
      return;
    }

    const workspaceId = channel.workspaceId;
    const fromPhone = message.from;

    // Step 2 — find or create the lead
    let lead = await this.leadRepository.findOne({
      where: { workspaceId, phone: fromPhone },
    });

    if (!lead) {
      lead = this.leadRepository.create({
        workspaceId,
        name: contactName,
        phone: fromPhone,
        status: 'new',
        temperature: 'warm',
        channelOrigin: 'WhatsApp Direct',
        channelId: channel.id,
        lastActivityAt: new Date(),
      });
      lead = await this.leadRepository.save(lead);
    } else {
      await this.leadRepository.update(lead.id, {
        lastActivityAt: new Date(),
      });
    }

    // Step 3 — find or create the conversation
    let conversation = await this.conversationRepository.findOne({
      where: { workspaceId, leadId: lead.id },
    });

    let isNewConversation = false;

    if (!conversation) {
      conversation = this.conversationRepository.create({
        workspaceId,
        leadId: lead.id,
        channelId: channel.id,
        status: 'open',
        unreadCount: 1,
        isAwaitingReply: false,
        lastMessageAt: new Date(),
      });
      conversation = await this.conversationRepository.save(conversation);
      isNewConversation = true;
    } else {
      await this.conversationRepository.update(conversation.id, {
        unreadCount: conversation.unreadCount + 1,
        lastMessageAt: new Date(),
        isAwaitingReply: false,
      });
    }

    // Step 4 — save the inbound message
    const savedMessage = await this.messageRepository.save(
      this.messageRepository.create({
        conversationId: conversation.id,
        workspaceId,
        direction: 'inbound',
        type: 'text',
        body: message.text?.body ?? '',
        waMessageId: message.id,
        status: 'delivered',
        sentAt: new Date(parseInt(message.timestamp, 10) * 1000),
      }),
    );

    // Step 5 — emit real-time events
    if (isNewConversation) {
      this.inboxGateway.emitNewConversation(workspaceId, {
        ...conversation,
        lead,
      });
    }

    this.inboxGateway.emitNewMessage(workspaceId, conversation.id, savedMessage);

    this.logger.log(
      `Inbound message processed: lead=${lead.id} conversation=${conversation.id}`,
    );
  }

  // ── Handle Message Status Update (sent/delivered/read/failed) ──────────

  private async handleStatusUpdate(waMessageId: string, status: string) {
    const message = await this.messageRepository.findOne({
      where: { waMessageId },
    });

    if (!message) return;

    const normalizedStatus = ['sent', 'delivered', 'read', 'failed'].includes(status)
      ? status
      : message.status;

    await this.messageRepository.update(message.id, {
      status: normalizedStatus as Message['status'],
    });

    this.inboxGateway.emitMessageStatus(
      message.workspaceId,
      message.conversationId,
      message.id,
      normalizedStatus,
    );
  }
}