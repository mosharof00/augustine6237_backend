import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  Query,
  UseGuards,
  Req,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { Request } from 'express';
import { JwtAuthGuard } from 'src/modules/auth/guards/jwt-auth.guard';
import { ControlPanelService } from './control-panel.service';
import { UpdateUserStatusDto } from './dto/update-user-status.dto';
import { FeatureBetDto } from './dto/feature-bet.dto';
import { ReviewWithdrawalDto } from './dto/review-withdrawal.dto';
import { AdminWalletCreditDto } from './dto/admin-wallet-credit.dto';
import { UpdateFxRateDto } from './dto/update-fx-rate.dto';

@ApiTags('admin')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('admin')
export class ControlPanelController {
  constructor(private readonly controlPanelService: ControlPanelService) {}

  @ApiOperation({
    summary: 'Get administrative macro statistics and liquidity overview',
  })
  @Get('overview')
  async getOverview() {
    const data = await this.controlPanelService.getOverview();
    return {
      success: true,
      message: 'Admin metrics overview retrieved',
      data,
    };
  }

  @ApiOperation({ summary: 'Get paginated user directory' })
  @Get('users')
  async getUsers(
    @Query('search') search?: string,
    @Query('status') status?: string,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
  ) {
    const data = await this.controlPanelService.getUsers({
      search,
      status,
      page,
      limit,
    });
    return {
      success: true,
      message: 'User directory retrieved',
      data,
    };
  }

  @ApiOperation({ summary: 'Update user status (ACTIVE / SUSPENDED)' })
  @Patch('users/:id/status')
  async updateUserStatus(
    @Param('id') userId: string,
    @Body() dto: UpdateUserStatusDto,
  ) {
    const data = await this.controlPanelService.updateUserStatus(userId, dto);
    return {
      success: true,
      message: 'User status updated successfully',
      data,
    };
  }

  @ApiOperation({ summary: 'Toggle promotional / featured status for a bet' })
  @Post('bets/:id/feature')
  async featureBet(@Param('id') betId: string, @Body() dto: FeatureBetDto) {
    const data = await this.controlPanelService.featureBet(betId, dto);
    return {
      success: true,
      message: 'Bet promotional status updated',
      data,
    };
  }

  @ApiOperation({ summary: 'Get pending withdrawal requests' })
  @Get('withdrawals')
  async getPendingWithdrawals() {
    const data = await this.controlPanelService.getPendingWithdrawals();
    return {
      success: true,
      message: 'Pending withdrawals retrieved',
      data,
    };
  }

  @ApiOperation({ summary: 'Approve or reject a withdrawal request' })
  @Post('withdrawals/:id/review')
  async reviewWithdrawal(
    @Param('id') txId: string,
    @Body() dto: ReviewWithdrawalDto,
  ) {
    const data = await this.controlPanelService.reviewWithdrawal(txId, dto);
    return {
      success: true,
      message: 'Withdrawal request processed',
      data,
    };
  }

  @ApiOperation({
    summary: 'Staging admin credit to a user wallet in NGN (R-028)',
  })
  @Post('wallet/credit')
  async creditWallet(@Req() req: Request, @Body() dto: AdminWalletCreditDto) {
    const adminId = (req.user as any)?.userId ?? (req.user as any)?.id;
    return this.controlPanelService.creditWallet(dto, adminId);
  }

  @ApiOperation({
    summary: 'Update Admin company USD→NGN FX rate (R-027 / DEC-009)',
  })
  @Patch('fx-rate')
  async updateFxRate(@Req() req: Request, @Body() dto: UpdateFxRateDto) {
    const adminId = (req.user as any)?.userId ?? (req.user as any)?.id;
    const data = await this.controlPanelService.updateFxRate(dto, adminId);
    return {
      success: true,
      message: 'Company USD→NGN rate updated',
      data,
    };
  }
}
