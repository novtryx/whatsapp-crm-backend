import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('workspaces')
export class Workspace {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ length: 255 })
  name!: string;

  @Column({ length: 100, unique: true })
  slug!: string;

  @Column({ name: 'logo_url', type: 'text', nullable: true })
  logoUrl?: string;

  @Column({ nullable: true })
  region?: string;

  @Column({ name: 'operational_base', nullable: true })
  operationalBase?: string;

  @Column({ default: 'Africa/Lagos' })
  timezone!: string;

  @Column({
    type: 'enum',
    enum: ['starter', 'growth', 'enterprise'],
    default: 'starter',
  })
  plan!: 'starter' | 'growth' | 'enterprise';

  @Column({
    name: 'billing_frequency',
    type: 'enum',
    enum: ['monthly', 'annual'],
    default: 'monthly',
  })
  billingFrequency!: 'monthly' | 'annual';

  @Column({ name: 'seats_total', default: 2 })
  seatsTotal!: number;

  @Column({ name: 'channels_total', default: 1 })
  channelsTotal!: number;

  @Column({ name: 'is_active', default: false })
  isActive!: boolean;

  @Column({ name: 'trial_ends_at', type: 'timestamptz', nullable: true })
  trialEndsAt?: Date;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}