import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsEnum,
  IsNumber,
  IsArray,
  IsInt,
  Min,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreatePropertyDto {
  @ApiProperty({ example: 'Luxury 4 Bedroom Duplex in Lekki Phase 1' })
  @IsString()
  @IsNotEmpty()
  title!: string;

  @ApiProperty({ enum: ['land', 'residential', 'commercial', 'mixed'] })
  @IsEnum(['land', 'residential', 'commercial', 'mixed'])
  type!: 'land' | 'residential' | 'commercial' | 'mixed';

  @ApiProperty({ example: 150000000 })
  @IsNumber()
  @Min(0)
  price!: number;

  @ApiProperty({ example: 'Lekki Phase 1, Lagos' })
  @IsString()
  @IsNotEmpty()
  location!: string;

  @ApiPropertyOptional({ example: '450 sqm' })
  @IsString()
  @IsOptional()
  area?: string;

  @ApiPropertyOptional({ example: 4 })
  @IsInt()
  @IsOptional()
  bedrooms?: number;

  @ApiPropertyOptional({ example: 3 })
  @IsInt()
  @IsOptional()
  bathrooms?: number;

  @ApiPropertyOptional({ example: 'A luxury duplex with modern finishes' })
  @IsString()
  @IsOptional()
  description?: string;

  @ApiPropertyOptional({ example: ['Swimming Pool', 'BQ', 'Generator'] })
  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  features?: string[];
}