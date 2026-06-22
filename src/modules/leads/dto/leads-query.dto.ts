import { IsOptional, IsEnum, IsString, IsUUID } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { PaginationDto } from '../../../common/dto/pagination.dto';

export class LeadsQueryDto extends PaginationDto {
  @ApiPropertyOptional({
    enum: ['new', 'contacted', 'inspection_scheduled', 'negotiation', 'payment_pending', 'closed_won', 'closed_lost'],
  })
  @IsEnum(['new', 'contacted', 'inspection_scheduled', 'negotiation', 'payment_pending', 'closed_won', 'closed_lost'])
  @IsOptional()
  status?: string;

  @ApiPropertyOptional({ enum: ['hot', 'warm', 'cold'] })
  @IsEnum(['hot', 'warm', 'cold'])
  @IsOptional()
  temperature?: string;

  @ApiPropertyOptional()
  @IsUUID()
  @IsOptional()
  assignedAgentId?: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  search?: string;
}