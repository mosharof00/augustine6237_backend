import { ApiProperty } from '@nestjs/swagger';
import { IsNumber, Min } from 'class-validator';

export class UpdateFxRateDto {
  @ApiProperty({
    example: 1600,
    description: 'Admin company USD→NGN rate (R-027)',
  })
  @IsNumber()
  @Min(1)
  company_usd_ngn_rate: number;
}
