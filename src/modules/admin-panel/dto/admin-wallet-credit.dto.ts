import { ApiProperty } from '@nestjs/swagger';
import { IsNumber, IsOptional, IsString, Min } from 'class-validator';

export class AdminWalletCreditDto {
  @ApiProperty({ example: 'cuid_user_123' })
  @IsString()
  user_id: string;

  @ApiProperty({ example: 5000, description: 'Amount in NGN' })
  @IsNumber()
  @Min(0.01)
  amount: number;

  @ApiProperty({
    example: 'Staging top-up for QA',
    required: false,
  })
  @IsOptional()
  @IsString()
  note?: string;
}
