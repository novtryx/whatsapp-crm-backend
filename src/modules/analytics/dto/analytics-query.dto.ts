import { IsOptional, IsEnum } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class AnalyticsQueryDto {
  @ApiPropertyOptional({ enum: ['7d', '30d', '90d'], default: '30d' })
  @IsEnum(['7d', '30d', '90d'])
  @IsOptional()
  range?: '7d' | '30d' | '90d' = '30d';
}