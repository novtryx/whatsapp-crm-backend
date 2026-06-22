import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { Workspace } from '../workspaces/workspace.entity';
import { Lead } from '../leads/lead.entity';
import { User } from '../users/user.entity';

@Entity('conversations')
export class Conversation {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'workspace_id' })
  workspaceId!: string;

  @ManyToOne(() => Workspace, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'workspace_id' })
  workspace!: Workspace;

  @Column({ name: 'lead_id' })
  leadId!: string;

  @ManyToOne(() => Lead, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'lead_id' })
  lead!: Lead;

  @Column({ name: 'channel_id', nullable: true })
  channelId?: string;

  @Column({ name: 'assigned_agent_id', nullable: true })
  assignedAgentId?: string;

  @ManyToOne(() => User, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'assigned_agent_id' })
  assignedAgent?: User;

  @Column({ name: 'wa_conversation_id', nullable: true })
  waConversationId?: string;

  @Column({
    type: 'enum',
    enum: ['open', 'resolved', 'pending'],
    default: 'open',
  })
  status!: 'open' | 'resolved' | 'pending';

  @Column({ name: 'is_urgent', default: false })
  isUrgent!: boolean;

  @Column({ name: 'is_awaiting_reply', default: false })
  isAwaitingReply!: boolean;

  @Column({ name: 'unread_count', default: 0 })
  unreadCount!: number;

  @Column({ name: 'last_message_at', type: 'timestamptz', nullable: true })
  lastMessageAt?: Date;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}