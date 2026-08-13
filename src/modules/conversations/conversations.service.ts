import { Injectable, Logger, NotFoundException, Inject, forwardRef } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, FindOptionsWhere } from 'typeorm';
import { Conversation } from './conversation.entity';
import { Message } from './message.entity';
import { SendMessageDto } from './dto/send-message.dto';
import { ConversationsQueryDto } from './dto/conversations-query.dto';
import { PaginationDto, paginate } from '../../common/dto/pagination.dto';
import { WhatsAppService } from '../whatsapp/whatsapp.service';
import { InboxGateway } from '../../gateway/inbox.gateway';

@Injectable()
export class ConversationsService {
  private readonly logger = new Logger(ConversationsService.name);

  constructor(
    @InjectRepository(Conversation)
    private conversationRepository: Repository<Conversation>,

    @InjectRepository(Message)
    private messageRepository: Repository<Message>,

    private whatsappService: WhatsAppService,

    // InboxGateway comes from the @Global() GatewayModule — injectable here
    // without ConversationsModule importing GatewayModule (see whatsapp.module.ts
    // for why that import is deliberately avoided).
    @Inject(forwardRef(() => InboxGateway))
    private inboxGateway: InboxGateway,
  ) {}

  // ── List Conversations (Inbox) ─────────────────────────────────────────

  async findAll(
    workspaceId: string,
    userId: string,
    query: ConversationsQueryDto,
  ) {
    const where: FindOptionsWhere<Conversation> = { workspaceId };

    if (query.status) where.status = query.status as any;
    if (query.urgent) where.isUrgent = true;
    if (query.mine) where.assignedAgentId = userId;
    if (query.unassigned) where.assignedAgentId = undefined;

    const [items, total] = await this.conversationRepository.findAndCount({
      where,
      relations: {
        lead: true,
        assignedAgent: true,
      },
      order: { lastMessageAt: 'DESC' },
      take: query.limit,
      skip: query.skip,
    });

    // The Conversation entity doesn't denormalize the last message body, and
    // the inbox list UI needs a preview snippet per row — fetch the single
    // most recent message per conversation in one query rather than N+1.
    const conversationIds = items.map((c) => c.id);
    let previewByConversationId: Record<string, Message> = {};

    if (conversationIds.length) {
      const previews = await this.messageRepository
        .createQueryBuilder('message')
        .distinctOn(['message.conversation_id'])
        .where('message.conversation_id IN (:...ids)', { ids: conversationIds })
        .orderBy('message.conversation_id')
        .addOrderBy('message.sent_at', 'DESC')
        .getMany();

      previewByConversationId = Object.fromEntries(
        previews.map((m) => [m.conversationId, m]),
      );
    }

    const itemsWithPreview = items.map((c) => ({
      ...c,
      lastMessagePreview: previewByConversationId[c.id]
        ? {
            body: previewByConversationId[c.id].body,
            direction: previewByConversationId[c.id].direction,
          }
        : null,
    }));

    return paginate(itemsWithPreview, total, query);
  }

  // ── Get Single Conversation with Messages ──────────────────────────────

  async findOne(workspaceId: string, conversationId: string) {
    const conversation = await this.conversationRepository.findOne({
      where: { id: conversationId, workspaceId },
      relations: {
        lead: true,
        assignedAgent: true,
      },
    });

    if (!conversation) {
      throw new NotFoundException('Conversation not found');
    }

    const messages = await this.messageRepository.find({
      where: { conversationId, workspaceId },
      relations: { sentBy: true },
      order: { sentAt: 'ASC' },
    });

    return { ...conversation, messages };
  }

  // ── Get Message History (Paginated) ────────────────────────────────────

  async getMessages(
    workspaceId: string,
    conversationId: string,
    pagination: PaginationDto,
  ) {
    const conversation = await this.conversationRepository.findOne({
      where: { id: conversationId, workspaceId },
    });

    if (!conversation) {
      throw new NotFoundException('Conversation not found');
    }

    const [items, total] = await this.messageRepository.findAndCount({
      where: { conversationId, workspaceId },
      relations: { sentBy: true },
      order: { sentAt: 'DESC' }, // newest first for scroll-up pagination
      take: pagination.limit,
      skip: pagination.skip,
    });

    return paginate(items, total, pagination);
  }

  // ── Send Outbound Message ──────────────────────────────────────────────
  // Saves the message, dispatches it to Meta's Cloud API via WhatsAppService,
  // then broadcasts the result over the /inbox WebSocket so every connected
  // agent (including the sender's other tabs) sees it immediately.

  async sendMessage(
    workspaceId: string,
    conversationId: string,
    senderId: string,
    dto: SendMessageDto,
  ) {
    const conversation = await this.conversationRepository.findOne({
      where: { id: conversationId, workspaceId },
      relations: { lead: true },
    });

    if (!conversation) {
      throw new NotFoundException('Conversation not found');
    }

    let message = await this.messageRepository.save(
      this.messageRepository.create({
        conversationId,
        workspaceId,
        sentById: senderId,
        direction: 'outbound',
        type: dto.type ?? 'text',
        body: dto.body,
        mediaUrl: dto.mediaUrl,
        status: 'sent',
        sentAt: new Date(),
      }),
    );

    // Dispatch to the WhatsApp Cloud API. A failure here shouldn't blow up
    // the request — the message is already saved, so we mark it 'failed'
    // and let the agent see/retry it, same as WhatsApp's own web client.
    try {
      if (!conversation.lead?.phone) {
        throw new Error('This lead has no phone number on file');
      }

      // getActiveChannel() (unlike findAll()) returns the raw entity
      // including accessToken, which we need server-side to call Meta.
      const channel = await this.whatsappService.getActiveChannel(workspaceId);

      if (!channel?.accessToken || !channel?.phoneNumberId) {
        throw new Error('No connected WhatsApp channel for this workspace');
      }

      const { waMessageId } = await this.whatsappService.sendMessage({
        to: conversation.lead.phone,
        body: dto.body,
        phoneNumberId: channel.phoneNumberId,
        accessToken: channel.accessToken,
      });

      await this.messageRepository.update(message.id, { waMessageId });
      message = { ...message, waMessageId };
    } catch (error) {
      const errorMessage = (error as Error).message ?? 'Unknown error';
      this.logger.warn(
        `WhatsApp dispatch failed for message ${message.id}: ${errorMessage}`,
      );
      await this.messageRepository.update(message.id, {
        status: 'failed',
        errorCode: errorMessage.slice(0, 255),
      });
      message = { ...message, status: 'failed', errorCode: errorMessage };
    }

    await this.conversationRepository.update(conversationId, {
      lastMessageAt: message.sentAt,
      isAwaitingReply: true,
    });

    this.inboxGateway.emitNewMessage(workspaceId, conversationId, message);
    this.inboxGateway.emitConversationUpdated(workspaceId, {
      id: conversationId,
      lastMessageAt: message.sentAt,
      isAwaitingReply: true,
    });

    return message;
  }

  // ── Assign Agent to Conversation ───────────────────────────────────────

  async assign(workspaceId: string, conversationId: string, agentId: string) {
    const conversation = await this.conversationRepository.findOne({
      where: { id: conversationId, workspaceId },
    });

    if (!conversation) {
      throw new NotFoundException('Conversation not found');
    }

    await this.conversationRepository.update(conversationId, {
      assignedAgentId: agentId,
    });

    const updated = await this.findOne(workspaceId, conversationId);
    this.inboxGateway.emitConversationUpdated(workspaceId, updated);
    return updated;
  }

  // ── Update Conversation Status ─────────────────────────────────────────

  async updateStatus(workspaceId: string, conversationId: string, status: string) {
    const conversation = await this.conversationRepository.findOne({
      where: { id: conversationId, workspaceId },
    });

    if (!conversation) {
      throw new NotFoundException('Conversation not found');
    }

    await this.conversationRepository.update(conversationId, {
      status: status as Conversation['status'],
    });

    const updated = await this.findOne(workspaceId, conversationId);
    this.inboxGateway.emitConversationUpdated(workspaceId, updated);
    return updated;
  }

  // ── Mark as Read ────────────────────────────────────────────────────────

  async markAsRead(workspaceId: string, conversationId: string) {
    const conversation = await this.conversationRepository.findOne({
      where: { id: conversationId, workspaceId },
    });

    if (!conversation) {
      throw new NotFoundException('Conversation not found');
    }

    await this.conversationRepository.update(conversationId, {
      unreadCount: 0,
    });

    this.inboxGateway.emitConversationUpdated(workspaceId, {
      id: conversationId,
      unreadCount: 0,
    });

    return { message: 'Marked as read' };
  }
}