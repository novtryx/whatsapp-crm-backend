import {
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Like, FindOptionsWhere } from 'typeorm';
import { Lead } from './lead.entity';
import { LeadNote } from './lead-note.entity';
import { LeadStatusHistory } from './lead-status-history.entity';
import { CreateLeadDto } from './dto/create-lead.dto';
import { UpdateLeadDto } from './dto/update-lead.dto';
import { CreateLeadNoteDto } from './dto/create-lead-note.dto';
import { LeadsQueryDto } from './dto/leads-query.dto';
import { paginate } from '../../common/dto/pagination.dto';

@Injectable()
export class LeadsService {
  constructor(
    @InjectRepository(Lead)
    private leadRepository: Repository<Lead>,

    @InjectRepository(LeadNote)
    private leadNoteRepository: Repository<LeadNote>,

    @InjectRepository(LeadStatusHistory)
    private leadStatusHistoryRepository: Repository<LeadStatusHistory>,
  ) {}

  // ── Create Lead ────────────────────────────────────────────────────────

  async create(workspaceId: string, dto: CreateLeadDto) {
    const lead = this.leadRepository.create({
      ...dto,
      workspaceId,
      channelOrigin: dto.channelOrigin ?? 'WhatsApp Direct',
    });

    return this.leadRepository.save(lead);
  }

  // ── List Leads ─────────────────────────────────────────────────────────

  async findAll(workspaceId: string, query: LeadsQueryDto) {
    const where: FindOptionsWhere<Lead> = { workspaceId };

    if (query.status) where.status = query.status as any;
    if (query.temperature) where.temperature = query.temperature as any;
    if (query.assignedAgentId) where.assignedAgentId = query.assignedAgentId;
    if (query.search) where.name = Like(`%${query.search}%`);

    const [items, total] = await this.leadRepository.findAndCount({
      where,
      relations: {
        assignedAgent: true,
      },
      order: { lastActivityAt: 'DESC' },
      take: query.limit,
      skip: query.skip,
    });

    return paginate(items, total, query);
  }

  // ── Get Single Lead ────────────────────────────────────────────────────

  async findOne(workspaceId: string, leadId: string) {
    const lead = await this.leadRepository.findOne({
      where: { id: leadId, workspaceId },
      relations: {
        assignedAgent: true,
      },
    });

    if (!lead) {
      throw new NotFoundException('Lead not found');
    }

    const notes = await this.leadNoteRepository.find({
      where: { leadId, workspaceId },
      relations: { author: true },
      order: { createdAt: 'DESC' },
    });

    const statusHistory = await this.leadStatusHistoryRepository.find({
      where: { leadId, workspaceId },
      relations: { changedBy: true },
      order: { createdAt: 'DESC' },
    });

    return { ...lead, notes, statusHistory };
  }

  // ── Update Lead ────────────────────────────────────────────────────────

  async update(workspaceId: string, leadId: string, dto: UpdateLeadDto, userId: string) {
  const lead = await this.leadRepository.findOne({
    where: { id: leadId, workspaceId },
  });

  if (!lead) {
    throw new NotFoundException('Lead not found');
  }

  // If status is changing log it in status history
  if (dto.status && dto.status !== lead.status) {
    await this.leadStatusHistoryRepository.save({
      leadId,
      workspaceId,
      changedById: userId,
      fromStatus: lead.status,
      toStatus: dto.status,
    });
  }

  const updateData: Partial<Lead> = {
    lastActivityAt: new Date(),
  };

  if (dto.name !== undefined) updateData.name = dto.name;
  if (dto.phone !== undefined) updateData.phone = dto.phone;
  if (dto.email !== undefined) updateData.email = dto.email;
  if (dto.status !== undefined) updateData.status = dto.status as Lead['status'];
  if (dto.temperature !== undefined) updateData.temperature = dto.temperature;
  if (dto.assignedAgentId !== undefined) updateData.assignedAgentId = dto.assignedAgentId;
  if (dto.linkedPropertyId !== undefined) updateData.linkedPropertyId = dto.linkedPropertyId;

  await this.leadRepository.update(leadId, updateData);

  return this.findOne(workspaceId, leadId);
}
  // ── Delete Lead ────────────────────────────────────────────────────────

  async remove(workspaceId: string, leadId: string) {
    const lead = await this.leadRepository.findOne({
      where: { id: leadId, workspaceId },
    });

    if (!lead) {
      throw new NotFoundException('Lead not found');
    }

    await this.leadRepository.delete(leadId);

    return { message: 'Lead deleted successfully' };
  }

  // ── Add Note ───────────────────────────────────────────────────────────

  async addNote(
    workspaceId: string,
    leadId: string,
    authorId: string,
    dto: CreateLeadNoteDto,
  ) {
    const lead = await this.leadRepository.findOne({
      where: { id: leadId, workspaceId },
    });

    if (!lead) {
      throw new NotFoundException('Lead not found');
    }

    const note = this.leadNoteRepository.create({
      leadId,
      workspaceId,
      authorId,
      body: dto.body,
    });

    return this.leadNoteRepository.save(note);
  }

  // ── Assign Agent ───────────────────────────────────────────────────────

  async assign(workspaceId: string, leadId: string, agentId: string) {
    const lead = await this.leadRepository.findOne({
      where: { id: leadId, workspaceId },
    });

    if (!lead) {
      throw new NotFoundException('Lead not found');
    }

    await this.leadRepository.update(leadId, {
      assignedAgentId: agentId,
      lastActivityAt: new Date(),
    });

    return this.findOne(workspaceId, leadId);
  }

  // ── Update Status ──────────────────────────────────────────────────────

  async updateStatus(
    workspaceId: string,
    leadId: string,
    status: string,
    userId: string,
  ) {
    return this.update(workspaceId, leadId, { status }, userId);
  }
}