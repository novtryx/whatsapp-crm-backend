import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, FindOptionsWhere, Between, MoreThanOrEqual, LessThanOrEqual } from 'typeorm';
import { Inspection } from './inspection.entity';
import { CreateInspectionDto } from './dto/create-inspection.dto';
import { UpdateInspectionDto } from './dto/update-inspection.dto';
import { InspectionsQueryDto } from './dto/inspections-query.dto';
import { paginate } from '../../common/dto/pagination.dto';

@Injectable()
export class InspectionsService {
  constructor(
    @InjectRepository(Inspection)
    private inspectionRepository: Repository<Inspection>,
  ) {}

  // ── Create Inspection ──────────────────────────────────────────────────

  async create(workspaceId: string, dto: CreateInspectionDto) {
    const inspection = this.inspectionRepository.create({
      workspaceId,
      leadId: dto.leadId,
      propertyId: dto.propertyId,
      agentId: dto.agentId,
      scheduledAt: new Date(dto.scheduledAt),
      notes: dto.notes,
      status: 'scheduled',
    });

    return this.inspectionRepository.save(inspection);
  }

  // ── List Inspections ───────────────────────────────────────────────────

  async findAll(workspaceId: string, query: InspectionsQueryDto) {
    const where: FindOptionsWhere<Inspection> = { workspaceId };

    if (query.status) where.status = query.status as any;
    if (query.agentId) where.agentId = query.agentId;

    if (query.from && query.to) {
      where.scheduledAt = Between(new Date(query.from), new Date(query.to));
    } else if (query.from) {
      where.scheduledAt = MoreThanOrEqual(new Date(query.from));
    } else if (query.to) {
      where.scheduledAt = LessThanOrEqual(new Date(query.to));
    }

    const [items, total] = await this.inspectionRepository.findAndCount({
      where,
      relations: {
        lead: true,
        property: true,
        agent: true,
      },
      order: { scheduledAt: 'ASC' },
      take: query.limit,
      skip: query.skip,
    });

    return paginate(items, total, query);
  }

  // ── Get Single Inspection ──────────────────────────────────────────────

  async findOne(workspaceId: string, inspectionId: string) {
    const inspection = await this.inspectionRepository.findOne({
      where: { id: inspectionId, workspaceId },
      relations: {
        lead: true,
        property: true,
        agent: true,
      },
    });

    if (!inspection) {
      throw new NotFoundException('Inspection not found');
    }

    return inspection;
  }

  // ── Update Inspection ──────────────────────────────────────────────────

  async update(workspaceId: string, inspectionId: string, dto: UpdateInspectionDto) {
    await this.findOne(workspaceId, inspectionId);

    const updateData: Partial<Inspection> = {};

    if (dto.agentId !== undefined) updateData.agentId = dto.agentId;
    if (dto.status !== undefined) {
      updateData.status = dto.status;
      if (dto.status === 'completed') {
        updateData.completedAt = new Date();
      }
    }
    if (dto.scheduledAt !== undefined) updateData.scheduledAt = new Date(dto.scheduledAt);
    if (dto.notes !== undefined) updateData.notes = dto.notes;

    await this.inspectionRepository.update(inspectionId, updateData);

    return this.findOne(workspaceId, inspectionId);
  }

  // ── Cancel Inspection ───────────────────────────────────────────────────

  async remove(workspaceId: string, inspectionId: string) {
    await this.findOne(workspaceId, inspectionId);

    await this.inspectionRepository.update(inspectionId, {
      status: 'cancelled',
    });

    return { message: 'Inspection cancelled successfully' };
  }
}