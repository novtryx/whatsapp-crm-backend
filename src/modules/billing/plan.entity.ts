import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('plans')
export class Plan {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({
    type: 'enum',
    enum: ['starter', 'growth', 'enterprise'],
    unique: true,
  })
  slug!: 'starter' | 'growth' | 'enterprise';

  @Column({ length: 100 })
  name!: string;

  @Column({ type: 'text', nullable: true })
  tagline?: string;

  @Column({ name: 'monthly_price_kobo', type: 'bigint', nullable: true })
  monthlyPriceKobo?: number;

  @Column({ name: 'annual_price_kobo', type: 'bigint', nullable: true })
  annualPriceKobo?: number;

  @Column({ name: 'annual_savings_kobo', type: 'bigint', nullable: true })
  annualSavingsKobo?: number;

  @Column({ default: 'NGN' })
  currency!: string;

  @Column({ name: 'is_custom_pricing', default: false })
  isCustomPricing!: boolean;

  @Column({ name: 'is_most_popular', default: false })
  isMostPopular!: boolean;

  @Column({ name: 'channels_label', nullable: true })
  channelsLabel?: string;

  @Column({ name: 'seats_label', nullable: true })
  seatsLabel?: string;

  @Column({ name: 'core_features_label', nullable: true })
  coreFeaturesLabel?: string;

  @Column({ name: 'analytics_label', nullable: true })
  analyticsLabel?: string;

  @Column({ name: 'support_label', nullable: true })
  supportLabel?: string;

  @Column({ name: 'has_automations', default: false })
  hasAutomations!: boolean;

  @Column({ name: 'has_api_access', default: false })
  hasApiAccess!: boolean;

  @Column({ name: 'has_data_exports', default: false })
  hasDataExports!: boolean;

  @Column({ name: 'feature_list', type: 'text', array: true, default: '{}' })
  featureList!: string[];

  @Column({ name: 'cta_label', length: 100 })
  ctaLabel!: string;

  @Column({
    name: 'cta_action',
    type: 'enum',
    enum: ['start_trial', 'contact_sales'],
  })
  ctaAction!: 'start_trial' | 'contact_sales';

  @Column({ name: 'trial_days', default: 14 })
  trialDays!: number;

  @Column({ name: 'display_order', default: 0 })
  displayOrder!: number;

  @Column({ name: 'is_active', default: true })
  isActive!: boolean;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}