import { IsOptional, IsEnum, IsString } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { PaginationDto } from '../../../common/dto/pagination.dto';

export class PropertiesQueryDto extends PaginationDto {
  @ApiPropertyOptional({ enum: ['land', 'residential', 'commercial', 'mixed'] })
  @IsEnum(['land', 'residential', 'commercial', 'mixed'])
  @IsOptional()
  type?: string;

  @ApiPropertyOptional({ enum: ['available', 'under_offer', 'sold'] })
  @IsEnum(['available', 'under_offer', 'sold'])
  @IsOptional()
  status?: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  search?: string;
}