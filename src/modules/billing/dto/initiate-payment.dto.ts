import { IsEnum } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class InitiatePaymentDto {
  @ApiProperty({ enum: ['starter', 'growth'] })
  @IsEnum(['starter', 'growth'])
  plan!: 'starter' | 'growth';

  @ApiProperty({ enum: ['monthly', 'annual'] })
  @IsEnum(['monthly', 'annual'])
  billingFrequency!: 'monthly' | 'annual';

  @ApiProperty({ enum: ['paystack', 'flutterwave'] })
  @IsEnum(['paystack', 'flutterwave'])
  provider!: 'paystack' | 'flutterwave';
}