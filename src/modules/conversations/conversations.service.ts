import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, FindOptionsWhere } from 'typeorm';
import { Conversation } from './conversation.entity';
import { Message } from './message.entity';
import { SendMessageDto } from './dto/send-message.dto';
import { ConversationsQueryDto } from './dto/conversations-query.dto';
import { PaginationDto, paginate } from '../../common/dto/pagination.dto';

@Injectable()
export class ConversationsService {
  constructor(
    @InjectRepository(Conversation)
    private conversationRepository: Repository<Conversation>,

    @InjectRepository(Message)
    private messageRepository: Repository<Message>,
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

    return paginate(items, total, query);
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
  // The WhatsApp module will hook in here to actually dispatch to Meta Cloud API.

  async sendMessage(
    workspaceId: string,
    conversationId: string,
    senderId: string,
    dto: SendMessageDto,
  ) {
    const conversation = await this.conversationRepository.findOne({
      where: { id: conversationId, workspaceId },
    });

    if (!conversation) {
      throw new NotFoundException('Conversation not found');
    }

    const message = this.messageRepository.create({
      conversationId,
      workspaceId,
      sentById: senderId,
      direction: 'outbound',
      type: dto.type ?? 'text',
      body: dto.body,
      mediaUrl: dto.mediaUrl,
      status: 'sent',
      sentAt: new Date(),
    });

    const savedMessage = await this.messageRepository.save(message);

    await this.conversationRepository.update(conversationId, {
      lastMessageAt: new Date(),
      isAwaitingReply: true,
    });

    return savedMessage;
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

    return this.findOne(workspaceId, conversationId);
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

    return this.findOne(workspaceId, conversationId);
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

    return { message: 'Marked as read' };
  }
}