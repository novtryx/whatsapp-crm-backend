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

@Entity('properties')
export class Property {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'workspace_id' })
  workspaceId!: string;

  @ManyToOne(() => Workspace, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'workspace_id' })
  workspace!: Workspace;

  @Column({ length: 255 })
  title!: string;

  @Column({
    type: 'enum',
    enum: ['land', 'residential', 'commercial', 'mixed'],
  })
  type!: 'land' | 'residential' | 'commercial' | 'mixed';

  @Column({
    type: 'enum',
    enum: ['available', 'under_offer', 'sold'],
    default: 'available',
  })
  status!: 'available' | 'under_offer' | 'sold';

  @Column({ type: 'bigint' })
  price!: number;

  @Column({ length: 255 })
  location!: string;

  @Column({ nullable: true })
  area?: string;

  @Column({ type: 'smallint', nullable: true })
  bedrooms?: number;

  @Column({ type: 'smallint', nullable: true })
  bathrooms?: number;

  @Column({ type: 'text', nullable: true })
  description?: string;

  @Column({ type: 'text', array: true, nullable: true })
  features?: string[];

  @Column({ name: 'image_urls', type: 'text', array: true, nullable: true })
  imageUrls?: string[];

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}