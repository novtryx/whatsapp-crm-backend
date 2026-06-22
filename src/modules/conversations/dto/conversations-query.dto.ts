import { IsOptional, IsEnum, IsBoolean } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { PaginationDto } from '../../../common/dto/pagination.dto';

export class ConversationsQueryDto extends PaginationDto {
  @ApiPropertyOptional({ enum: ['open', 'resolved', 'pending'] })
  @IsEnum(['open', 'resolved', 'pending'])
  @IsOptional()
  status?: string;

  @ApiPropertyOptional({ description: 'Filter by conversations assigned to current user' })
  @IsBoolean()
  @Transform(({ value }) => value === 'true')
  @IsOptional()
  mine?: boolean;

  @ApiPropertyOptional({ description: 'Filter urgent conversations' })
  @IsBoolean()
  @Transform(({ value }) => value === 'true')
  @IsOptional()
  urgent?: boolean;

  @ApiPropertyOptional({ description: 'Filter unassigned conversations' })
  @IsBoolean()
  @Transform(({ value }) => value === 'true')
  @IsOptional()
  unassigned?: boolean;
}