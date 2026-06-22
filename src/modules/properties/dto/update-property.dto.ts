import {
  IsString,
  IsOptional,
  IsEnum,
  IsNumber,
  IsArray,
  IsInt,
  Min,
} from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class UpdatePropertyDto {
  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  title?: string;

  @ApiPropertyOptional({ enum: ['land', 'residential', 'commercial', 'mixed'] })
  @IsEnum(['land', 'residential', 'commercial', 'mixed'])
  @IsOptional()
  type?: 'land' | 'residential' | 'commercial' | 'mixed';

  @ApiPropertyOptional({ enum: ['available', 'under_offer', 'sold'] })
  @IsEnum(['available', 'under_offer', 'sold'])
  @IsOptional()
  status?: 'available' | 'under_offer' | 'sold';

  @ApiPropertyOptional({ example: 150000000 })
  @IsNumber()
  @Min(0)
  @IsOptional()
  price?: number;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  location?: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  area?: string;

  @ApiPropertyOptional()
  @IsInt()
  @IsOptional()
  bedrooms?: number;

  @ApiPropertyOptional()
  @IsInt()
  @IsOptional()
  bathrooms?: number;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  description?: string;

  @ApiPropertyOptional()
  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  features?: string[];
}