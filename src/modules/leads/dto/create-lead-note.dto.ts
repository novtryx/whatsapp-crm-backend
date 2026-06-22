import { IsString, IsNotEmpty } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateLeadNoteDto {
  @ApiProperty({ example: 'Client is very interested in the Lekki property' })
  @IsString()
  @IsNotEmpty()
  body!: string;
}