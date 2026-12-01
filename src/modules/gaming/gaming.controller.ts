import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  UseGuards,
  Req,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { Request } from 'express';
import { JwtAuthGuard } from 'src/modules/auth/guards/jwt-auth.guard';
import { GamingService } from './gaming.service';
import { SubmitGamingScoreDto } from './dto/submit-gaming-score.dto';
import { AcceptGamingBetDto } from './dto/accept-gaming-bet.dto';

@ApiTags('gaming')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('gaming')
export class GamingController {
  constructor(private readonly gamingService: GamingService) {}

  @ApiOperation({
    summary:
      'List admin-configurable PlayStation / console game form templates',
  })
  @Get('game-forms')
  async listGameForms() {
    const data = await this.gamingService.listGameForms();
    return {
      success: true,
      message: 'Gaming game forms retrieved',
      data,
    };
  }

  @ApiOperation({
    summary:
      'Accept a PlayStation 1v1 bet (team + EA ID + stake) and start 40-min countdown',
  })
  @Post(':bet_id/accept')
  async acceptBet(
    @Req() req: Request,
    @Param('bet_id') betId: string,
    @Body() dto: AcceptGamingBetDto,
  ) {
    const userId = (req.user as any)?.userId ?? (req.user as any)?.id;
    const data = await this.gamingService.acceptBet(userId, betId, dto);
    return {
      success: true,
      message: 'PlayStation bet accepted — 40-minute countdown started',
      data,
    };
  }

  @ApiOperation({
    summary:
      'Submit player console match score and verification proof for 1v1 gaming wager',
  })
  @Post(':bet_id/submit-score')
  async submitScore(
    @Req() req: Request,
    @Param('bet_id') betId: string,
    @Body() dto: SubmitGamingScoreDto,
  ) {
    const userId = (req.user as any)?.userId ?? (req.user as any)?.id;
    const data = await this.gamingService.submitScore(userId, betId, dto);
    const msg =
      data.status === 'MATCHED'
        ? 'Both player scores matched! Match automatically resolved.'
        : data.status === 'DRAW'
          ? 'Tied score — bet voided and stakes returned.'
          : data.status === 'MISMATCH'
            ? 'Score mismatch detected! Escalated to dispute + KYC hold.'
            : 'Score recorded. Awaiting opponent score submission.';

    return {
      success: true,
      message: msg,
      data,
    };
  }

  @ApiOperation({
    summary:
      'Get dual-player console match status, submitted scores and dispute state',
  })
  @Get(':bet_id/match-check')
  async getMatchCheck(@Param('bet_id') betId: string) {
    const data = await this.gamingService.getMatchCheck(betId);
    return {
      success: true,
      message: 'Gaming match status retrieved',
      data,
    };
  }
}
