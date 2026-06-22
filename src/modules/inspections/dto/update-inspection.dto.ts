import {
  IsString,
  IsOptional,
  IsUUID,
  IsDateString,
  IsEnum,
} from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class UpdateInspectionDto {
  @ApiPropertyOptional()
  @IsUUID()
  @IsOptional()
  agentId?: string;

  @ApiPropertyOptional({ enum: ['scheduled', 'completed', 'cancelled'] })
  @IsEnum(['scheduled', 'completed', 'cancelled'])
  @IsOptional()
  status?: 'scheduled' | 'completed' | 'cancelled';

  @ApiPropertyOptional({ example: '2026-07-02T14:00:00.000Z' })
  @IsDateString()
  @IsOptional()
  scheduledAt?: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  notes?: string;
}