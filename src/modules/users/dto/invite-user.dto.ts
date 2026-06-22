import { IsEmail, IsEnum } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import type { UserRole } from '../../../common/decorators/roles.decorator';

export class InviteUserDto {
  @ApiProperty({ example: 'agent@acmerealty.com' })
  @IsEmail()
  email!: string;

  @ApiProperty({ enum: ['admin', 'manager', 'agent'], example: 'agent' })
  @IsEnum(['admin', 'manager', 'agent'])
  role!: UserRole;
}