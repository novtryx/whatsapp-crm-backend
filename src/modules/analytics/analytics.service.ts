import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Lead } from '../leads/lead.entity';
import { Property } from '../properties/property.entity';
import { User } from '../users/user.entity';
import { Message } from '../conversations/message.entity';
import { Conversation } from '../conversations/conversation.entity';

@Injectable()
export class AnalyticsService {
  constructor(
    @InjectRepository(Lead)
    private leadRepository: Repository<Lead>,

    @InjectRepository(Property)
    private propertyRepository: Repository<Property>,

    @InjectRepository(User)
    private userRepository: Repository<User>,

    @InjectRepository(Message)
    private messageRepository: Repository<Message>,

    @InjectRepository(Conversation)
    private conversationRepository: Repository<Conversation>,
  ) {}

  private rangeToDays(range: '7d' | '30d' | '90d'): number {
    return { '7d': 7, '30d': 30, '90d': 90 }[range];
  }

  // ── Summary KPI Block ──────────────────────────────────────────────────

  async getSummary(workspaceId: string, range: '7d' | '30d' | '90d') {
    const days = this.rangeToDays(range);

    const totalLeads = await this.leadRepository
      .createQueryBuilder('lead')
      .where('lead.workspace_id = :workspaceId', { workspaceId })
      .andWhere(`lead.created_at >= NOW() - INTERVAL '${days} days'`)
      .getCount();

    const closeRatioResult = await this.leadRepository
      .createQueryBuilder('lead')
      .select(
        `ROUND(
          COUNT(*) FILTER (WHERE lead.status = 'closed_won')::numeric
          / NULLIF(COUNT(*) FILTER (WHERE lead.status IN ('closed_won','closed_lost')), 0) * 100,
          1
        )`,
        'closeRatio',
      )
      .where('lead.workspace_id = :workspaceId', { workspaceId })
      .andWhere(`lead.created_at >= NOW() - INTERVAL '${days} days'`)
      .getRawOne();

    const pipelineValueResult = await this.leadRepository
      .createQueryBuilder('lead')
      .leftJoin('properties', 'p', 'p.id = lead.linked_property_id')
      .select('COALESCE(SUM(p.price), 0)', 'totalValue')
      .where('lead.workspace_id = :workspaceId', { workspaceId })
      .andWhere("lead.status NOT IN ('closed_won', 'closed_lost')")
      .getRawOne();

    const activeConversations = await this.conversationRepository.count({
      where: { workspaceId, status: 'open' },
    });

    return {
      totalLeadsCapture: totalLeads,
      closeRatio: parseFloat(closeRatioResult?.closeRatio ?? '0'),
      pipelineValue: parseInt(pipelineValueResult?.totalValue ?? '0', 10),
      activeConversations,
    };
  }

  // ── Lead Velocity (Time Series) ────────────────────────────────────────

  async getLeadsVelocity(workspaceId: string, range: '7d' | '30d' | '90d') {
    const days = this.rangeToDays(range);

    const results = await this.leadRepository
      .createQueryBuilder('lead')
      .select("date_trunc('day', lead.created_at)", 'date')
      .addSelect('COUNT(*)', 'leadsCreated')
      .addSelect(
        "COUNT(*) FILTER (WHERE lead.status = 'closed_won')",
        'closedWon',
      )
      .where('lead.workspace_id = :workspaceId', { workspaceId })
      .andWhere(`lead.created_at >= NOW() - INTERVAL '${days} days'`)
      .groupBy('1')
      .orderBy('1', 'ASC')
      .getRawMany();

    return results.map((r) => ({
      date: r.date,
      leadsCreated: parseInt(r.leadsCreated, 10),
      closedWon: parseInt(r.closedWon, 10),
    }));
  }

  // ── Pipeline Value By Stage ─────────────────────────────────────────────

  async getPipelineValue(workspaceId: string) {
    const results = await this.leadRepository
      .createQueryBuilder('lead')
      .leftJoin('properties', 'p', 'p.id = lead.linked_property_id')
      .select('lead.status', 'status')
      .addSelect('COUNT(*)', 'leadCount')
      .addSelect('COALESCE(SUM(p.price), 0)', 'pipelineValue')
      .where('lead.workspace_id = :workspaceId', { workspaceId })
      .andWhere("lead.status NOT IN ('closed_won', 'closed_lost')")
      .groupBy('lead.status')
      .getRawMany();

    return results.map((r) => ({
      status: r.status,
      leadCount: parseInt(r.leadCount, 10),
      pipelineValue: parseInt(r.pipelineValue, 10),
    }));
  }

  // ── Agent Efficiency ────────────────────────────────────────────────────

  async getAgentEfficiency(workspaceId: string) {
    const results = await this.userRepository
      .createQueryBuilder('u')
      .leftJoin('leads', 'l', 'l.assigned_agent_id = u.id AND l.workspace_id = :workspaceId', { workspaceId })
      .select('u.id', 'id')
      .addSelect('u.name', 'name')
      .addSelect('COUNT(l.id)', 'leadsHandled')
      .addSelect(
        "COUNT(l.id) FILTER (WHERE l.status = 'closed_won')",
        'closedWon',
      )
      .addSelect(
        `ROUND(
          COUNT(l.id) FILTER (WHERE l.status = 'closed_won')::numeric
          / NULLIF(COUNT(l.id), 0) * 100, 1
        )`,
        'conversionRate',
      )
      .where('u.workspace_id = :workspaceId', { workspaceId })
      .andWhere('u.is_active = true')
      .groupBy('u.id')
      .addGroupBy('u.name')
      .orderBy('"conversionRate"', 'DESC', 'NULLS LAST')
      .getRawMany();

    return results.map((r) => ({
      id: r.id,
      name: r.name,
      leadsHandled: parseInt(r.leadsHandled, 10),
      closedWon: parseInt(r.closedWon, 10),
      conversionRate: r.conversionRate ? parseFloat(r.conversionRate) : 0,
    }));
  }

  // ── Channel Health (Source Distribution) ────────────────────────────────

  async getChannelHealth(workspaceId: string) {
    const results = await this.leadRepository
      .createQueryBuilder('lead')
      .select('lead.channel_origin', 'channelOrigin')
      .addSelect('COUNT(*)', 'leadCount')
      .where('lead.workspace_id = :workspaceId', { workspaceId })
      .groupBy('lead.channel_origin')
      .orderBy('"leadCount"', 'DESC')
      .getRawMany();

    return results.map((r) => ({
      channelOrigin: r.channelOrigin,
      leadCount: parseInt(r.leadCount, 10),
    }));
  }
}