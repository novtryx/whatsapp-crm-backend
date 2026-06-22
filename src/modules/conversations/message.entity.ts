import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { Conversation } from './conversation.entity';
import { User } from '../users/user.entity';

@Entity('messages')
export class Message {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'conversation_id' })
  conversationId!: string;

  @ManyToOne(() => Conversation, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'conversation_id' })
  conversation!: Conversation;

  @Column({ name: 'workspace_id' })
  workspaceId!: string;

  @Column({ name: 'sent_by_id', nullable: true })
  sentById?: string;

  @ManyToOne(() => User, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'sent_by_id' })
  sentBy?: User;

  @Column({ name: 'wa_message_id', nullable: true })
  waMessageId?: string;

  @Column({
    type: 'enum',
    enum: ['inbound', 'outbound'],
  })
  direction!: 'inbound' | 'outbound';

  @Column({
    type: 'enum',
    enum: ['text', 'image', 'document', 'audio', 'video'],
    default: 'text',
  })
  type!: 'text' | 'image' | 'document' | 'audio' | 'video';

  @Column({ type: 'text', nullable: true })
  body?: string;

  @Column({ name: 'media_url', type: 'text', nullable: true })
  mediaUrl?: string;

  @Column({ name: 'media_mime_type', nullable: true })
  mediaMimeType?: string;

  @Column({
    type: 'enum',
    enum: ['sent', 'delivered', 'read', 'failed'],
    default: 'sent',
  })
  status!: 'sent' | 'delivered' | 'read' | 'failed';

  @Column({ name: 'error_code', nullable: true })
  errorCode?: string;

  @Column({ name: 'sent_at', type: 'timestamptz', default: () => 'NOW()' })
  sentAt!: Date;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
}