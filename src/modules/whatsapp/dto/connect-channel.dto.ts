import { IsString, IsNotEmpty, IsOptional } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class ConnectChannelDto {
  @ApiProperty({ example: '+15556666466' })
  @IsString()
  @IsNotEmpty()
  phoneNumber!: string;

  @ApiPropertyOptional({ example: 'Acme Realty Sales' })
  @IsString()
  @IsOptional()
  displayName?: string;

  @ApiProperty({ example: '1199472706579351' })
  @IsString()
  @IsNotEmpty()
  phoneNumberId!: string;

  @ApiProperty({ example: '2532383457286728' })
  @IsString()
  @IsNotEmpty()
  wabaId!: string;

  @ApiProperty({ description: 'Permanent or temporary access token from Meta' })
  @IsString()
  @IsNotEmpty()
  accessToken!: string;
}