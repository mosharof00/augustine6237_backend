import { Test, TestingModule } from '@nestjs/testing';
import { GamingService } from './gaming.service';
import { PrismaService } from 'src/prisma/prisma.service';
import { BetsService } from 'src/modules/bets/bets.service';
import { NotFoundException, BadRequestException } from '@nestjs/common';

describe('GamingService', () => {
  let service: GamingService;

  const mockPrismaService = {
    bet: {
      findUnique: jest.fn(),
      update: jest.fn(),
    },
    gamingMatchCheck: {
      upsert: jest.fn(),
      findMany: jest.fn(),
    },
    betDispute: {
      findFirst: jest.fn(),
      create: jest.fn(),
    },
    betParticipant: {
      create: jest.fn(),
      update: jest.fn(),
    },
    gamingGameForm: {
      findMany: jest.fn(),
      createMany: jest.fn(),
    },
    user: {
      findUnique: jest.fn(),
      update: jest.fn(),
    },
  };

  const mockBetsService = {
    resolveBet: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GamingService,
        { provide: PrismaService, useValue: mockPrismaService },
        { provide: BetsService, useValue: mockBetsService },
      ],
    }).compile();

    service = module.get<GamingService>(GamingService);
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('listGameForms', () => {
    it('returns active forms', async () => {
      mockPrismaService.gamingGameForm.findMany.mockResolvedValue([
        {
          id: 'ggf_1',
          console_type: 'PlayStation 5',
          game_title: 'EA SPORTS FC',
          game_edition: '26',
          play_modes: ['ONLINE', 'LOCAL'],
          requires_ea_id: true,
        },
      ]);
      const res = await service.listGameForms();
      expect(res).toHaveLength(1);
      expect(res[0].countdown_minutes).toBe(40);
      expect(res[0].match_duration_minutes).toBe(6);
    });
  });

  describe('acceptBet', () => {
    it('starts 40-min countdown on accept', async () => {
      mockPrismaService.bet.findUnique.mockResolvedValue({
        id: 'b1',
        ps_mode: 'ONLINE_PUBLIC',
        category: 'PLAYSTATION',
        creator_id: 'u-creator',
        status: 'ACTIVE',
        accepted_at: null,
        back_pool: 300,
        participants: [{ id: 'p1', user_id: 'u-creator', stake: 300 }],
      });
      mockPrismaService.betParticipant.create.mockResolvedValue({});
      mockPrismaService.betParticipant.update.mockResolvedValue({});
      mockPrismaService.bet.update.mockResolvedValue({
        ps_mode: 'ONLINE_PUBLIC',
        creator_team: 'Spain',
        opponent_team: 'France',
        creator_ea_id: 'Alex_EA',
        opponent_ea_id: 'Sam_EA',
        match_duration_minutes: 6,
      });

      const res = await service.acceptBet('u-opp', 'b1', {
        team: 'France',
        ea_id: 'Sam_EA',
        stake: 300,
      });

      expect(res.status).toBe('ACCEPTED');
      expect(res.countdown_minutes).toBe(40);
      expect(res.score_deadline_at).toBeTruthy();
      expect(mockPrismaService.bet.update).toHaveBeenCalled();
    });

    it('rejects mismatched stake', async () => {
      mockPrismaService.bet.findUnique.mockResolvedValue({
        id: 'b1',
        ps_mode: 'ONLINE_PUBLIC',
        category: 'PLAYSTATION',
        creator_id: 'u-creator',
        status: 'ACTIVE',
        accepted_at: null,
        back_pool: 300,
        participants: [{ id: 'p1', user_id: 'u-creator', stake: 300 }],
      });
      await expect(
        service.acceptBet('u-opp', 'b1', {
          team: 'France',
          ea_id: 'Sam_EA',
          stake: 100,
        }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('submitScore', () => {
    it('should throw NotFoundException if bet not found', async () => {
      mockPrismaService.bet.findUnique.mockResolvedValue(null);

      await expect(
        service.submitScore('u1', 'b_none', {
          my_score: 3,
          opponent_score: 1,
        }),
      ).rejects.toThrow(NotFoundException);
    });

    it('should return AWAITING_OPPONENT when only 1 player has submitted', async () => {
      mockPrismaService.bet.findUnique.mockResolvedValue({
        id: 'b1',
        participants: [{ user_id: 'u1', side: 'BACK', stake: 100 }],
        score_deadline_at: null,
      });
      mockPrismaService.gamingMatchCheck.upsert.mockResolvedValue({});
      mockPrismaService.gamingMatchCheck.findMany.mockResolvedValue([
        {
          player_id: 'u1',
          my_score: 3,
          opponent_score: 1,
        },
      ]);

      const res = await service.submitScore('u1', 'b1', {
        my_score: 3,
        opponent_score: 1,
      });

      expect(res.status).toBe('AWAITING_OPPONENT');
      expect(res.my_score).toBe(3);
    });

    it('should auto-resolve and declare winner when dual scores match', async () => {
      mockPrismaService.bet.findUnique.mockResolvedValue({
        id: 'b1',
        participants: [
          { user_id: 'u1', side: 'BACK', stake: 100 },
          { user_id: 'u2', side: 'OPPOSE', stake: 100 },
        ],
        score_deadline_at: null,
      });
      mockPrismaService.gamingMatchCheck.upsert.mockResolvedValue({});
      mockPrismaService.gamingMatchCheck.findMany.mockResolvedValue([
        { player_id: 'u1', my_score: 3, opponent_score: 1 },
        { player_id: 'u2', my_score: 1, opponent_score: 3 },
      ]);
      mockBetsService.resolveBet.mockResolvedValue({});

      const res = await service.submitScore('u2', 'b1', {
        my_score: 1,
        opponent_score: 3,
      });

      expect(res.status).toBe('MATCHED');
      expect(res.is_auto_resolved).toBe(true);
      expect(res.winner_id).toBe('u1');
      expect(mockBetsService.resolveBet).toHaveBeenCalledWith(
        'b1',
        { winning_side: 'BACK' },
        'u2',
      );
    });

    it('should void and refund on draw', async () => {
      mockPrismaService.bet.findUnique.mockResolvedValue({
        id: 'b1',
        participants: [
          { user_id: 'u1', side: 'BACK', stake: 100 },
          { user_id: 'u2', side: 'OPPOSE', stake: 100 },
        ],
        score_deadline_at: null,
      });
      mockPrismaService.gamingMatchCheck.upsert.mockResolvedValue({});
      mockPrismaService.gamingMatchCheck.findMany.mockResolvedValue([
        { player_id: 'u1', my_score: 2, opponent_score: 2 },
        { player_id: 'u2', my_score: 2, opponent_score: 2 },
      ]);
      mockPrismaService.user.update.mockResolvedValue({});
      mockPrismaService.bet.update.mockResolvedValue({});

      const res = await service.submitScore('u2', 'b1', {
        my_score: 2,
        opponent_score: 2,
      });

      expect(res.status).toBe('DRAW');
      expect(res.is_voided).toBe(true);
      expect(mockPrismaService.user.update).toHaveBeenCalledTimes(2);
    });

    it('should escalate into dispute + KYC when dual scores conflict', async () => {
      mockPrismaService.bet.findUnique.mockResolvedValue({
        id: 'b1',
        participants: [
          { user_id: 'u1', side: 'BACK', stake: 100 },
          { user_id: 'u2', side: 'OPPOSE', stake: 100 },
        ],
        score_deadline_at: null,
      });
      mockPrismaService.gamingMatchCheck.upsert.mockResolvedValue({});
      mockPrismaService.gamingMatchCheck.findMany.mockResolvedValue([
        { player_id: 'u1', my_score: 3, opponent_score: 1 },
        { player_id: 'u2', my_score: 2, opponent_score: 0 },
      ]);
      mockPrismaService.betDispute.findFirst.mockResolvedValue(null);
      mockPrismaService.betDispute.create.mockResolvedValue({
        id: 'disp_conflict',
      });
      mockPrismaService.user.findUnique.mockResolvedValue({
        id: 'u1',
        kyc_status: 'UNVERIFIED',
      });
      mockPrismaService.user.update.mockResolvedValue({});

      const res = await service.submitScore('u2', 'b1', {
        my_score: 2,
        opponent_score: 0,
      });

      expect(res.status).toBe('MISMATCH');
      expect(res.is_auto_disputed).toBe(true);
      expect(res.dispute_id).toBe('disp_conflict');
      expect(res.kyc_triggered).toBe(true);
      expect(mockPrismaService.bet.update).toHaveBeenCalledWith({
        where: { id: 'b1' },
        data: { escrow_status: 'DISPUTED' },
      });
    });
  });

  describe('getMatchCheck', () => {
    it('should return submissions and status', async () => {
      mockPrismaService.bet.findUnique.mockResolvedValue({
        id: 'b1',
        status: 'ACTIVE',
        score_deadline_at: null,
        match_duration_minutes: 6,
      });
      mockPrismaService.gamingMatchCheck.findMany.mockResolvedValue([
        {
          player_id: 'u1',
          gamertag: 'Alex_PSN',
          platform: 'PLAYSTATION',
          my_score: 3,
          opponent_score: 1,
          proof_url: null,
          created_at: new Date('2026-11-11'),
          player: { name: 'Alex Mercer' },
        },
      ]);

      const res = await service.getMatchCheck('b1');
      expect(res.bet_id).toBe('b1');
      expect(res.match_status).toBe('AWAITING_OPPONENT');
      expect(res.submissions).toHaveLength(1);
      expect(res.match_duration_minutes).toBe(6);
    });
  });
});
