import { IsString, IsNotEmpty, IsEnum, IsOptional } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class SendMessageDto {
  @ApiProperty({ example: 'Hello, the property is still available!' })
  @IsString()
  @IsNotEmpty()
  body!: string;

  @ApiPropertyOptional({ enum: ['text', 'image', 'document', 'audio', 'video'], default: 'text' })
  @IsEnum(['text', 'image', 'document', 'audio', 'video'])
  @IsOptional()
  type?: 'text' | 'image' | 'document' | 'audio' | 'video' = 'text';

  @ApiPropertyOptional({ example: 'https://res.cloudinary.com/image.jpg' })
  @IsString()
  @IsOptional()
  mediaUrl?: string;
}