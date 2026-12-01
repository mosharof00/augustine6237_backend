import { ApiProperty } from '@nestjs/swagger';
import {
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';

export class AcceptGamingBetDto {
  @ApiProperty({ example: 'France', description: 'Opponent team / side name' })
  @IsNotEmpty()
  @IsString()
  team: string;

  @ApiProperty({
    example: 'Sam_EA',
    description: 'EA ID / gamertag (required for ONLINE modes)',
    required: false,
  })
  @IsOptional()
  @IsString()
  ea_id?: string;

  @ApiProperty({
    example: 300,
    description: 'Stake matching the creator (NGN or display currency)',
  })
  @IsNotEmpty()
  @IsNumber()
  @Min(1)
  stake: number;
}
