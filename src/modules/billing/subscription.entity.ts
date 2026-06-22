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

@Entity('subscriptions')
export class Subscription {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'workspace_id', unique: true })
  workspaceId!: string;

  @ManyToOne(() => Workspace, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'workspace_id' })
  workspace!: Workspace;

  @Column({
    type: 'enum',
    enum: ['starter', 'growth', 'enterprise'],
  })
  plan!: 'starter' | 'growth' | 'enterprise';

  @Column({
    name: 'billing_frequency',
    type: 'enum',
    enum: ['monthly', 'annual'],
  })
  billingFrequency!: 'monthly' | 'annual';

  @Column({
    type: 'enum',
    enum: ['trialing', 'active', 'past_due', 'cancelled'],
  })
  status!: 'trialing' | 'active' | 'past_due' | 'cancelled';

  @Column({ name: 'amount_kobo', type: 'bigint' })
  amountKobo!: number;

  @Column({ default: 'NGN' })
  currency!: string;

  @Column({
    type: 'enum',
    enum: ['paystack', 'flutterwave', 'manual'],
  })
  provider!: 'paystack' | 'flutterwave' | 'manual';

  @Column({ name: 'provider_sub_id', nullable: true })
  providerSubId?: string;

  @Column({ name: 'current_period_start', type: 'timestamptz', nullable: true })
  currentPeriodStart?: Date;

  @Column({ name: 'current_period_end', type: 'timestamptz', nullable: true })
  currentPeriodEnd?: Date;

  @Column({ name: 'trial_end', type: 'timestamptz', nullable: true })
  trialEnd?: Date;

  @Column({ name: 'cancelled_at', type: 'timestamptz', nullable: true })
  cancelledAt?: Date;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}