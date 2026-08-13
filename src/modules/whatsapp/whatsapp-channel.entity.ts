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

@Entity('whatsapp_channels')
export class WhatsAppChannel {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'workspace_id' })
  workspaceId!: string;

  @ManyToOne(() => Workspace, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'workspace_id' })
  workspace!: Workspace;

  @Column({ name: 'phone_number', length: 30 })
  phoneNumber!: string;

  @Column({ name: 'display_name', nullable: true })
  displayName?: string;

  @Column({ name: 'waba_id', nullable: true })
  wabaId?: string;

  @Column({ name: 'phone_number_id', nullable: true })
  phoneNumberId?: string;

  @Column({ name: 'access_token', type: 'text', nullable: true })
  accessToken?: string;

  @Column({
    type: 'enum',
    enum: ['pending', 'connected', 'disconnected'],
    default: 'pending',
  })
  status!: 'pending' | 'connected' | 'disconnected';

  @Column({ name: 'webhook_verified', default: false })
  webhookVerified!: boolean;

  @Column({ name: 'connected_at', type: 'timestamptz', nullable: true })
  connectedAt?: Date;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;

  @Column({ name: 'token_expires_at', type: 'timestamptz', nullable: true })
tokenExpiresAt?: Date;
}