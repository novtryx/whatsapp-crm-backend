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
import { User } from '../users/user.entity';

@Entity('leads')
export class Lead {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'workspace_id' })
  workspaceId!: string;

  @ManyToOne(() => Workspace, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'workspace_id' })
  workspace!: Workspace;

  @Column({ length: 255 })
  name!: string;

  @Column({ length: 30 })
  phone!: string;

  @Column({ nullable: true })
  email?: string;

  @Column({
    type: 'enum',
    enum: ['new', 'contacted', 'inspection_scheduled', 'negotiation', 'payment_pending', 'closed_won', 'closed_lost'],
    default: 'new',
  })
  status!: 'new' | 'contacted' | 'inspection_scheduled' | 'negotiation' | 'payment_pending' | 'closed_won' | 'closed_lost';

  @Column({
    type: 'enum',
    enum: ['hot', 'warm', 'cold'],
    default: 'warm',
  })
  temperature!: 'hot' | 'warm' | 'cold';

  @Column({ name: 'assigned_agent_id', nullable: true })
  assignedAgentId?: string;

  @ManyToOne(() => User, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'assigned_agent_id' })
  assignedAgent?: User;

  @Column({ name: 'linked_property_id', nullable: true })
  linkedPropertyId?: string;

  @Column({ name: 'channel_origin', default: 'WhatsApp Direct' })
  channelOrigin!: string;

  @Column({ name: 'channel_id', nullable: true })
  channelId?: string;

  @Column({ name: 'last_activity_at', type: 'timestamptz', default: () => 'NOW()' })
  lastActivityAt!: Date;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}