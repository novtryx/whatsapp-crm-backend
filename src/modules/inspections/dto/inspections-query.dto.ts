import { IsOptional, IsEnum, IsUUID, IsDateString } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { PaginationDto } from '../../../common/dto/pagination.dto';

export class InspectionsQueryDto extends PaginationDto {
  @ApiPropertyOptional({ enum: ['scheduled', 'completed', 'cancelled'] })
  @IsEnum(['scheduled', 'completed', 'cancelled'])
  @IsOptional()
  status?: string;

  @ApiPropertyOptional()
  @IsUUID()
  @IsOptional()
  agentId?: string;

  @ApiPropertyOptional({ example: '2026-07-01' })
  @IsDateString()
  @IsOptional()
  from?: string;

  @ApiPropertyOptional({ example: '2026-07-31' })
  @IsDateString()
  @IsOptional()
  to?: string;
}