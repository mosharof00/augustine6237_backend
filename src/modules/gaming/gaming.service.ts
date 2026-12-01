import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { BetsService } from 'src/modules/bets/bets.service';
import { SubmitGamingScoreDto } from './dto/submit-gaming-score.dto';
import { AcceptGamingBetDto } from './dto/accept-gaming-bet.dto';

const SCORE_COUNTDOWN_MS = 40 * 60 * 1000;

@Injectable()
export class GamingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly betsService: BetsService,
  ) {}

  async listGameForms() {
    let forms = await this.prisma.gamingGameForm.findMany({
      where: { is_active: true },
      orderBy: [{ sort_order: 'asc' }, { game_title: 'asc' }],
    });

    if (forms.length === 0) {
      // Seed defaults when table empty (dev / fresh DB without migration seed)
      await this.prisma.gamingGameForm.createMany({
        data: [
          {
            id: 'ggf_ps5_fc26',
            console_type: 'PlayStation 5',
            game_title: 'EA SPORTS FC',
            game_edition: '26',
            play_modes: ['ONLINE', 'LOCAL'],
            requires_ea_id: true,
            sort_order: 1,
          },
          {
            id: 'ggf_ps5_fc25',
            console_type: 'PlayStation 5',
            game_title: 'EA SPORTS FC',
            game_edition: '25',
            play_modes: ['ONLINE', 'LOCAL'],
            requires_ea_id: true,
            sort_order: 2,
          },
        ],
        skipDuplicates: true,
      });
      forms = await this.prisma.gamingGameForm.findMany({
        where: { is_active: true },
        orderBy: [{ sort_order: 'asc' }, { game_title: 'asc' }],
      });
    }

    return forms.map((f) => ({
      id: f.id,
      console_type: f.console_type,
      game_title: f.game_title,
      game_edition: f.game_edition,
      play_modes: f.play_modes,
      requires_ea_id: f.requires_ea_id,
      match_duration_minutes: 6,
      match_duration_note:
        'Full regulation match is 6 minutes (two 3-minute halves).',
      countdown_minutes: 40,
    }));
  }

  async acceptBet(userId: string, betId: string, dto: AcceptGamingBetDto) {
    const bet = await this.prisma.bet.findUnique({
      where: { id: betId },
      include: { participants: true },
    });
    if (!bet) {
      throw new NotFoundException('Bet not found');
    }
    if (!bet.ps_mode && bet.category !== 'PLAYSTATION') {
      throw new BadRequestException('Not a PlayStation bet');
    }
    if (bet.creator_id === userId) {
      throw new BadRequestException('Creator cannot accept their own bet');
    }
    if (bet.accepted_at) {
      throw new BadRequestException('Bet already accepted');
    }
    if (bet.status !== 'ACTIVE') {
      throw new BadRequestException('Bet is not open for acceptance');
    }
    if (bet.participants.some((p) => p.user_id === userId)) {
      throw new BadRequestException('You already joined this bet');
    }
    if (bet.participants.length >= 2) {
      throw new BadRequestException('PlayStation bets are 1v1 — already full');
    }

    const stake = Number(dto.stake);
    const creatorStake = Number(bet.participants[0]?.stake ?? bet.back_pool);
    if (stake !== creatorStake) {
      throw new BadRequestException(
        `Stake must match creator stake (${creatorStake})`,
      );
    }

    const online =
      bet.ps_mode === 'ONLINE_PUBLIC' || bet.ps_mode === 'ONLINE_PRIVATE';
    if (online && !dto.ea_id?.trim()) {
      throw new BadRequestException('Online PlayStation accept requires ea_id');
    }

    const acceptedAt = new Date();
    const scoreDeadline = new Date(acceptedAt.getTime() + SCORE_COUNTDOWN_MS);

    await this.prisma.betParticipant.create({
      data: {
        bet_id: betId,
        user_id: userId,
        side: 'OPPOSE',
        stake,
        matched_stake: stake,
      },
    });

    // Mark creator stake fully matched (1v1 equal stakes)
    const creator = bet.participants[0];
    if (creator) {
      await this.prisma.betParticipant.update({
        where: { id: creator.id },
        data: { matched_stake: stake },
      });
    }

    const updated = await this.prisma.bet.update({
      where: { id: betId },
      data: {
        opponent_team: dto.team.trim(),
        opponent_ea_id: dto.ea_id?.trim() || null,
        accepted_at: acceptedAt,
        score_deadline_at: scoreDeadline,
        total_pool: stake * 2,
        oppose_pool: stake,
        matched_pool: stake * 2,
        unmatched_pool: 0,
        payout_pool: stake * 2,
      },
    });

    return {
      bet_id: betId,
      status: 'ACCEPTED',
      ps_mode: updated.ps_mode,
      creator_team: updated.creator_team,
      opponent_team: updated.opponent_team,
      creator_ea_id: updated.creator_ea_id,
      opponent_ea_id: updated.opponent_ea_id,
      stake: stake.toFixed(2),
      prize_pool: (stake * 2).toFixed(2),
      match_duration_minutes: updated.match_duration_minutes ?? 6,
      match_duration_note:
        'Full regulation match is 6 minutes (two 3-minute halves).',
      accepted_at: acceptedAt.toISOString(),
      score_deadline_at: scoreDeadline.toISOString(),
      countdown_minutes: 40,
    };
  }

  async submitScore(userId: string, betId: string, dto: SubmitGamingScoreDto) {
    const bet = await this.prisma.bet.findUnique({
      where: { id: betId },
      include: { participants: true },
    });
    if (!bet) {
      throw new NotFoundException('Bet not found');
    }

    const isParticipant = bet.participants.some((p) => p.user_id === userId);
    if (!isParticipant) {
      throw new ForbiddenException('Only bet participants can submit scores');
    }

    if (
      bet.score_deadline_at &&
      new Date() > bet.score_deadline_at &&
      bet.escrow_status !== 'DISPUTED'
    ) {
      // Late submission still recorded but will escalate if incomplete/conflict
    }

    const platform = (dto.platform || 'PLAYSTATION').toUpperCase();

    await this.prisma.gamingMatchCheck.upsert({
      where: {
        bet_id_player_id: {
          bet_id: betId,
          player_id: userId,
        },
      },
      update: {
        my_score: dto.my_score,
        opponent_score: dto.opponent_score,
        platform,
        gamertag: dto.gamertag,
        proof_url: dto.proof_url,
      },
      create: {
        bet_id: betId,
        player_id: userId,
        my_score: dto.my_score,
        opponent_score: dto.opponent_score,
        platform,
        gamertag: dto.gamertag,
        proof_url: dto.proof_url,
      },
    });

    const allSubmissions = await this.prisma.gamingMatchCheck.findMany({
      where: { bet_id: betId },
      orderBy: { created_at: 'asc' },
    });

    if (allSubmissions.length < 2) {
      return {
        bet_id: betId,
        status: 'AWAITING_OPPONENT',
        my_score: dto.my_score,
        opponent_score: dto.opponent_score,
        score_deadline_at: bet.score_deadline_at,
      };
    }

    const [p1, p2] = allSubmissions;
    const isMatched =
      p1.my_score === p2.opponent_score && p1.opponent_score === p2.my_score;

    if (isMatched) {
      // Draw → void + refund both
      if (p1.my_score === p1.opponent_score) {
        await this.voidAndRefund(betId, bet.participants);
        return {
          bet_id: betId,
          status: 'DRAW',
          is_voided: true,
          scores: {
            player_1_score: p1.my_score,
            player_2_score: p2.my_score,
          },
          message: 'Tied score — bet voided and stakes returned',
        };
      }

      let winnerId: string | null = null;
      let winningSide: string | null = null;

      if (p1.my_score > p2.my_score) {
        winnerId = p1.player_id;
      } else if (p2.my_score > p1.my_score) {
        winnerId = p2.player_id;
      }

      if (winnerId) {
        const winnerParticipant = bet.participants.find(
          (p) => p.user_id === winnerId,
        );
        winningSide = winnerParticipant?.side || 'BACK';
      }

      if (winningSide) {
        try {
          await this.betsService.resolveBet(
            betId,
            { winning_side: winningSide as 'BACK' | 'OPPOSE' },
            userId,
          );
        } catch {
          // Fallback status update if resolve fails (e.g. already settled)
          await this.prisma.bet.update({
            where: { id: betId },
            data: {
              status: 'RESOLVED',
              escrow_status: 'SETTLED',
              winning_side: winningSide,
              resolved_at: new Date(),
            },
          });
        }
      }

      return {
        bet_id: betId,
        status: 'MATCHED',
        is_auto_resolved: true,
        winner_id: winnerId,
        scores: {
          player_1_score: p1.my_score,
          player_2_score: p2.my_score,
        },
      };
    }

    // Score mismatch: dispute + KYC trigger (R-023)
    let dispute = await this.prisma.betDispute.findFirst({
      where: { bet_id: betId, reason: 'SCORE_MISMATCH', status: 'OPEN' },
    });

    if (!dispute) {
      dispute = await this.prisma.betDispute.create({
        data: {
          bet_id: betId,
          creator_id: userId,
          reason: 'SCORE_MISMATCH',
          description: `Gaming score discrepancy: Player 1 reported ${p1.my_score}-${p1.opponent_score}, while Player 2 reported ${p2.my_score}-${p2.opponent_score}.`,
          evidence_url: dto.proof_url || p1.proof_url || p2.proof_url,
          status: 'OPEN',
        },
      });
    }

    await this.prisma.bet.update({
      where: { id: betId },
      data: { escrow_status: 'DISPUTED' },
    });

    const kycTriggered = await this.triggerKycForParticipants(
      bet.participants.map((p) => p.user_id),
    );

    return {
      bet_id: betId,
      status: 'MISMATCH',
      is_auto_disputed: true,
      dispute_id: dispute.id,
      kyc_triggered: kycTriggered,
      conflict: {
        player_1_claim: `${p1.my_score} - ${p1.opponent_score}`,
        player_2_claim: `${p2.my_score} - ${p2.opponent_score}`,
      },
    };
  }

  private async triggerKycForParticipants(userIds: string[]) {
    let triggered = false;
    for (const uid of userIds) {
      const user = await this.prisma.user.findUnique({ where: { id: uid } });
      if (!user) continue;
      const status = (user.kyc_status || 'UNVERIFIED').toUpperCase();
      if (status !== 'VERIFIED') {
        await this.prisma.user.update({
          where: { id: uid },
          data: { kyc_status: 'PENDING' },
        });
        triggered = true;
      }
    }
    return triggered;
  }

  private async voidAndRefund(
    betId: string,
    participants: Array<{ user_id: string; stake: any }>,
  ) {
    for (const p of participants) {
      const amount = Number(p.stake) || 0;
      if (amount > 0) {
        await this.prisma.user.update({
          where: { id: p.user_id },
          data: { balance: { increment: amount } },
        });
      }
    }
    await this.prisma.bet.update({
      where: { id: betId },
      data: {
        status: 'VOIDED',
        escrow_status: 'REFUNDED',
        resolved_at: new Date(),
        winning_side: null,
      },
    });
  }

  async getMatchCheck(betId: string) {
    const bet = await this.prisma.bet.findUnique({
      where: { id: betId },
    });
    if (!bet) {
      throw new NotFoundException('Bet not found');
    }

    const submissions = await this.prisma.gamingMatchCheck.findMany({
      where: { bet_id: betId },
      include: {
        player: { select: { id: true, username: true, name: true } },
      },
      orderBy: { created_at: 'asc' },
    });

    let matchStatus = 'AWAITING_SUBMISSIONS';
    let disputeId: string | null = null;
    let winnerId: string | null = null;

    if (bet.status === 'VOIDED') {
      matchStatus = 'DRAW';
    } else if (submissions.length === 1) {
      matchStatus = 'AWAITING_OPPONENT';
    } else if (submissions.length >= 2) {
      const [p1, p2] = submissions;
      const isMatched =
        p1.my_score === p2.opponent_score && p1.opponent_score === p2.my_score;

      if (isMatched) {
        if (p1.my_score === p1.opponent_score) {
          matchStatus = 'DRAW';
        } else {
          matchStatus = 'MATCHED';
          winnerId =
            p1.my_score > p2.my_score
              ? p1.player_id
              : p2.my_score > p1.my_score
                ? p2.player_id
                : null;
        }
      } else {
        matchStatus = 'MISMATCH';
        const dispute = await this.prisma.betDispute.findFirst({
          where: { bet_id: betId, reason: 'SCORE_MISMATCH' },
        });
        disputeId = dispute?.id || null;
      }
    }

    const now = Date.now();
    const deadlineMs = bet.score_deadline_at
      ? new Date(bet.score_deadline_at).getTime()
      : null;

    return {
      bet_id: betId,
      match_status: matchStatus,
      ps_mode: bet.ps_mode,
      console_type: bet.console_type,
      game_title: bet.game_title,
      game_edition: bet.game_edition,
      creator_team: bet.creator_team,
      opponent_team: bet.opponent_team,
      match_duration_minutes: bet.match_duration_minutes ?? 6,
      match_duration_note:
        'Full regulation match is 6 minutes (two 3-minute halves).',
      accepted_at: bet.accepted_at,
      score_deadline_at: bet.score_deadline_at,
      countdown_remaining_seconds:
        deadlineMs != null
          ? Math.max(0, Math.floor((deadlineMs - now) / 1000))
          : null,
      submissions: submissions.map((s) => ({
        player_id: s.player_id,
        gamertag: s.gamertag,
        platform: s.platform,
        my_score: s.my_score,
        opponent_score: s.opponent_score,
        proof_url: s.proof_url,
        submitted_at: s.created_at,
        player_name: (s.player as any)?.name ?? (s.player as any)?.username,
      })),
      dispute_id: disputeId,
      winner_id: winnerId,
    };
  }
}
