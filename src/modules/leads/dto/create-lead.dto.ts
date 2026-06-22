import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsEmail,
  IsEnum,
  IsUUID,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateLeadDto {
  @ApiProperty({ example: 'John Doe' })
  @IsString()
  @IsNotEmpty()
  name!: string;

  @ApiProperty({ example: '+2348012345678' })
  @IsString()
  @IsNotEmpty()
  phone!: string;

  @ApiPropertyOptional({ example: 'john@example.com' })
  @IsEmail()
  @IsOptional()
  email?: string;

  @ApiPropertyOptional({ enum: ['hot', 'warm', 'cold'], default: 'warm' })
  @IsEnum(['hot', 'warm', 'cold'])
  @IsOptional()
  temperature?: 'hot' | 'warm' | 'cold';

  @ApiPropertyOptional({ example: 'WhatsApp Direct' })
  @IsString()
  @IsOptional()
  channelOrigin?: string;

  @ApiPropertyOptional()
  @IsUUID()
  @IsOptional()
  assignedAgentId?: string;

  @ApiPropertyOptional()
  @IsUUID()
  @IsOptional()
  linkedPropertyId?: string;
}