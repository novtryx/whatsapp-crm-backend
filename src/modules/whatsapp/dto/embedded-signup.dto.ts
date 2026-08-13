import { IsString, IsNotEmpty } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class EmbeddedSignupDto {
  @ApiProperty({ description: 'Code returned by Facebook Embedded Signup popup' })
  @IsString()
  @IsNotEmpty()
  code!: string;
}