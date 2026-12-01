import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class BetChatMessageDto {
  @ApiProperty({ example: 'Did you see the final whistle?' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  text: string;
}
