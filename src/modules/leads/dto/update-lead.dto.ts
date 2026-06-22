import {
  IsString,
  IsOptional,
  IsEmail,
  IsEnum,
  IsUUID,
} from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class UpdateLeadDto {
  @ApiPropertyOptional({ example: 'John Doe' })
  @IsString()
  @IsOptional()
  name?: string;

  @ApiPropertyOptional({ example: '+2348012345678' })
  @IsString()
  @IsOptional()
  phone?: string;

  @ApiPropertyOptional({ example: 'john@example.com' })
  @IsEmail()
  @IsOptional()
  email?: string;

  @ApiPropertyOptional({
    enum: ['new', 'contacted', 'inspection_scheduled', 'negotiation', 'payment_pending', 'closed_won', 'closed_lost'],
  })
  @IsEnum(['new', 'contacted', 'inspection_scheduled', 'negotiation', 'payment_pending', 'closed_won', 'closed_lost'])
  @IsOptional()
  status?: string;

  @ApiPropertyOptional({ enum: ['hot', 'warm', 'cold'] })
  @IsEnum(['hot', 'warm', 'cold'])
  @IsOptional()
  temperature?: 'hot' | 'warm' | 'cold';

  @ApiPropertyOptional()
  @IsUUID()
  @IsOptional()
  assignedAgentId?: string;

  @ApiPropertyOptional()
  @IsUUID()
  @IsOptional()
  linkedPropertyId?: string;
}