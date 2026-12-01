/**
 * Rich Meggram demo seeder (Prisma) — verified users + feature fixtures.
 *
 * Usage (from backend root):
 *   npx tsx scripts/seed-meggram-demo.ts
 *
 * All demo accounts use password: Password123!
 */
import 'dotenv/config';
import * as bcrypt from 'bcrypt';
import { PrismaClient, MessageStatus } from '../prisma/generated/client';

const prisma = new PrismaClient();
const PASSWORD = 'Password123!';
const SALT_ROUNDS = 10;

type DemoUser = {
  email: string;
  name: string;
  username: string;
  bio: string;
  country: string;
  balance: number;
  wins: number;
  losses: number;
  kyc_status: string;
  points: number;
};

const DEMO_USERS: DemoUser[] = [
  {
    email: 'alice@meggram.test',
    name: 'Alice Bettor',
    username: 'alice_bets',
    bio: 'Crypto & sports handicapper. Always looking for edge.',
    country: 'US',
    balance: 2500,
    wins: 18,
    losses: 7,
    kyc_status: 'VERIFIED',
    points: 420,
  },
  {
    email: 'bob@meggram.test',
    name: 'Bob Challenger',
    username: 'bob_challenge',
    bio: 'PS5 FIFA grinder. Challenge me online.',
    country: 'NG',
    balance: 1800,
    wins: 22,
    losses: 11,
    kyc_status: 'VERIFIED',
    points: 510,
  },
  {
    email: 'cara@meggram.test',
    name: 'Cara Markets',
    username: 'cara_mkts',
    bio: 'Politics & macro markets. Data over vibes.',
    country: 'GB',
    balance: 3200,
    wins: 14,
    losses: 9,
    kyc_status: 'PENDING',
    points: 280,
  },
  {
    email: 'diego@meggram.test',
    name: 'Diego Social',
    username: 'diego_social',
    bio: 'Here for the feed, the banter, and the occasional stake.',
    country: 'MX',
    balance: 950,
    wins: 5,
    losses: 4,
    kyc_status: 'UNVERIFIED',
    points: 90,
  },
  {
    email: 'eva@meggram.test',
    name: 'Eva Edge',
    username: 'eva_edge',
    bio: 'Entertainment + box office prop queen.',
    country: 'US',
    balance: 1400,
    wins: 11,
    losses: 6,
    kyc_status: 'VERIFIED',
    points: 330,
  },
  {
    email: 'farid@meggram.test',
    name: 'Farid FC',
    username: 'farid_fc',
    bio: 'AFCON & EPL. Lagos nights, London odds.',
    country: 'NG',
    balance: 2100,
    wins: 16,
    losses: 8,
    kyc_status: 'VERIFIED',
    points: 390,
  },
  {
    email: 'gina@meggram.test',
    name: 'Gina Analyst',
    username: 'gina_ai',
    bio: 'Ask Meg power user. Research before you stake.',
    country: 'CA',
    balance: 2750,
    wins: 9,
    losses: 3,
    kyc_status: 'VERIFIED',
    points: 460,
  },
  {
    email: 'hassan@meggram.test',
    name: 'Hassan Whale',
    username: 'hassan_whale',
    bio: 'High stakes, clean settlement. KYC done.',
    country: 'AE',
    balance: 8500,
    wins: 31,
    losses: 12,
    kyc_status: 'VERIFIED',
    points: 880,
  },
  {
    email: 'ivy@meggram.test',
    name: 'Ivy Newcomer',
    username: 'ivy_new',
    bio: 'Just getting started — tip me good markets.',
    country: 'US',
    balance: 400,
    wins: 1,
    losses: 2,
    kyc_status: 'UNVERIFIED',
    points: 20,
  },
  {
    email: 'jake@meggram.test',
    name: 'Jake Dispute',
    username: 'jake_dispute',
    bio: 'Love a fair fight. Will open a dispute if needed.',
    country: 'GB',
    balance: 1100,
    wins: 7,
    losses: 7,
    kyc_status: 'REJECTED',
    points: 150,
  },
  {
    email: 'dev@meggram.test',
    name: 'Dev',
    username: 'dev_local',
    bio: 'Local developer account for end-to-end testing.',
    country: 'US',
    balance: 5000,
    wins: 3,
    losses: 1,
    kyc_status: 'VERIFIED',
    points: 100,
  },
  {
    email: 'admin@meggram.test',
    name: 'Meg Admin',
    username: 'meg_admin',
    bio: 'Platform admin seed user.',
    country: 'US',
    balance: 10000,
    wins: 0,
    losses: 0,
    kyc_status: 'VERIFIED',
    points: 0,
  },
];

function daysFromNow(days: number): Date {
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000);
}

function daysAgo(days: number): Date {
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000);
}

async function upsertUser(demo: DemoUser, passwordHash: string) {
  const now = new Date();
  const kycVerified =
    demo.kyc_status === 'VERIFIED'
      ? { kyc_verified_at: daysAgo(14), kyc_submitted_at: daysAgo(16), kyc_document_type: 'PASSPORT' }
      : demo.kyc_status === 'PENDING'
        ? { kyc_submitted_at: daysAgo(2), kyc_document_type: 'NATIONAL_ID' }
        : demo.kyc_status === 'REJECTED'
          ? {
              kyc_submitted_at: daysAgo(10),
              kyc_rejection_reason: 'Document photo unreadable — please resubmit.',
              kyc_document_type: 'DRIVERS_LICENSE',
            }
          : {};

  return prisma.user.upsert({
    where: { email: demo.email },
    create: {
      email: demo.email,
      name: demo.name,
      username: demo.username,
      bio: demo.bio,
      country: demo.country,
      password: passwordHash,
      balance: demo.balance,
      wins: demo.wins,
      losses: demo.losses,
      points: demo.points,
      kyc_status: demo.kyc_status,
      email_verified_at: now,
      status: 1,
      type: 'CLIENT',
      ...kycVerified,
    },
    update: {
      name: demo.name,
      username: demo.username,
      bio: demo.bio,
      country: demo.country,
      password: passwordHash,
      balance: demo.balance,
      wins: demo.wins,
      losses: demo.losses,
      points: demo.points,
      kyc_status: demo.kyc_status,
      email_verified_at: now,
      status: 1,
      ...kycVerified,
    },
  });
}

async function ensureGamingForms() {
  const forms = [
    {
      console_type: 'PS5',
      game_title: 'EA Sports FC 25',
      game_edition: 'Standard',
      requires_ea_id: true,
      sort_order: 1,
    },
    {
      console_type: 'PS5',
      game_title: 'EA Sports FC 25',
      game_edition: 'Ultimate',
      requires_ea_id: true,
      sort_order: 2,
    },
    {
      console_type: 'PS4',
      game_title: 'FIFA 23',
      game_edition: 'Standard',
      requires_ea_id: true,
      sort_order: 3,
    },
    {
      console_type: 'PS5',
      game_title: 'NBA 2K25',
      game_edition: 'Standard',
      requires_ea_id: false,
      sort_order: 4,
    },
  ];

  for (const f of forms) {
    const existing = await prisma.gamingGameForm.findFirst({
      where: {
        console_type: f.console_type,
        game_title: f.game_title,
        game_edition: f.game_edition,
      },
    });
    if (!existing) {
      await prisma.gamingGameForm.create({
        data: {
          ...f,
          play_modes: ['ONLINE', 'LOCAL'],
          is_active: true,
        },
      });
    }
  }
}

async function ensureFeeConfig() {
  const count = await prisma.platformFeeConfig.count();
  if (count === 0) {
    await prisma.platformFeeConfig.create({
      data: {
        commission_rate: 10,
        applies_to_profit: true,
        company_usd_ngn_rate: 1600,
        description: 'Demo default commission',
      },
    });
  }
}

type UserRow = Awaited<ReturnType<typeof upsertUser>>;

async function seedBets(users: Record<string, UserRow>) {
  const alice = users['alice@meggram.test'];
  const bob = users['bob@meggram.test'];
  const cara = users['cara@meggram.test'];
  const diego = users['diego@meggram.test'];
  const eva = users['eva@meggram.test'];
  const farid = users['farid@meggram.test'];
  const gina = users['gina@meggram.test'];
  const hassan = users['hassan@meggram.test'];
  const jake = users['jake@meggram.test'];
  const ivy = users['ivy@meggram.test'];
  const dev = users['dev@meggram.test'];

  const markets: Array<{
    key: string;
    title: string;
    description: string;
    category: string;
    country: string;
    creator: UserRow;
    status?: string;
    bet_type?: string;
    is_private?: boolean;
    is_featured?: boolean;
    publicly_verifiable?: boolean;
    verification_note?: string;
    deadline?: Date;
    days?: number;
    stakeBack?: { user: UserRow; amount: number };
    stakeOppose?: { user: UserRow; amount: number };
    outcomes?: string[];
    ps?: {
      mode: string;
      console_type: string;
      game_title: string;
      game_edition?: string;
      creator_team: string;
      creator_ea_id: string;
      opponent?: UserRow;
      opponent_team?: string;
      opponent_ea_id?: string;
      accepted?: boolean;
    };
    settled?: { winning_side: string; resolvedDaysAgo: number };
    comments?: Array<{ user: UserRow; content: string; stance?: string }>;
    insight?: boolean;
  }> = [
    {
      key: 'btc-100k',
      title: 'Will Bitcoin close above $100k this month?',
      description: 'Coinbase BTC-USD daily close (UTC) is the source of truth.',
      category: 'CRYPTO',
      country: 'US',
      creator: alice,
      is_featured: true,
      days: 12,
      publicly_verifiable: true,
      verification_note: 'https://www.coinbase.com/price/bitcoin',
      stakeBack: { user: alice, amount: 80 },
      stakeOppose: { user: hassan, amount: 80 },
      comments: [
        { user: gina, content: 'Ask Meg says momentum is mixed — size carefully.', stance: 'SPECTATOR' },
        { user: bob, content: 'Taking the oppose. Macro headwinds.', stance: 'OPPOSE' },
      ],
      insight: true,
    },
    {
      key: 'fed-cut',
      title: 'Will the US Fed cut rates at the next meeting?',
      description: 'Official FOMC statement decides the market.',
      category: 'POLITICS',
      country: 'US',
      creator: cara,
      is_featured: true,
      days: 20,
      stakeBack: { user: cara, amount: 50 },
      stakeOppose: { user: gina, amount: 45 },
      insight: true,
    },
    {
      key: 'chelsea-top4',
      title: 'Will Chelsea finish top-4 in Premier League?',
      description: 'Final Premier League table after last matchday.',
      category: 'SPORTS',
      country: 'GB',
      creator: farid,
      days: 45,
      stakeBack: { user: farid, amount: 40 },
      stakeOppose: { user: jake, amount: 35 },
    },
    {
      key: 'afcon-nga',
      title: 'Will Nigeria win AFCON 2026?',
      description: 'Tournament champion only; runner-up does not count.',
      category: 'SPORTS',
      country: 'NG',
      creator: bob,
      days: 60,
      stakeBack: { user: bob, amount: 60 },
      stakeOppose: { user: farid, amount: 55 },
      comments: [
        { user: diego, content: 'Super Eagles looking sharp in friendlies!', stance: 'BACK' },
      ],
      insight: true,
    },
    {
      key: 'box-office',
      title: 'Will a major Hollywood film break $1B this quarter?',
      description: 'Worldwide box office via Box Office Mojo.',
      category: 'ENTERTAINMENT',
      country: 'GLOBAL',
      creator: eva,
      days: 25,
      stakeBack: { user: eva, amount: 30 },
      stakeOppose: { user: ivy, amount: 20 },
    },
    {
      key: 'canada-cpi',
      title: 'Will Canada CPI stay under 3% next print?',
      description: 'Official Statistics Canada CPI YoY release.',
      category: 'PUBLIC_ISSUES',
      country: 'CA',
      creator: gina,
      days: 18,
      stakeBack: { user: gina, amount: 25 },
      stakeOppose: { user: cara, amount: 25 },
    },
    {
      key: 'ucl-winner',
      title: 'Who wins UEFA Champions League this season?',
      description: 'Multi-outcome club market. Pick one.',
      category: 'SPORTS',
      country: 'GB',
      creator: hassan,
      bet_type: 'CUSTOM',
      days: 90,
      outcomes: ['Real Madrid', 'Manchester City', 'Bayern Munich', 'PSG', 'Arsenal'],
      stakeBack: { user: hassan, amount: 100 },
      is_featured: true,
    },
    {
      key: 'private-bbq',
      title: 'Private friends bet: Who cooks better BBQ?',
      description: 'Invite-only weekend cook-off. Evidence: group vote.',
      category: 'PUBLIC_ISSUES',
      country: 'US',
      creator: diego,
      is_private: true,
      publicly_verifiable: false,
      verification_note: 'Group photo + majority vote in chat',
      days: 7,
      stakeBack: { user: diego, amount: 15 },
      stakeOppose: { user: alice, amount: 15 },
    },
    {
      key: 'ps-fc25-online',
      title: 'PS FC25: Alice vs Bob — Winner takes stake',
      description: 'Online PS5 match. Submit scores within deadline after accept.',
      category: 'SPORTS',
      country: 'NG',
      creator: alice,
      days: 3,
      publicly_verifiable: false,
      verification_note: 'Screenshot of final scoreboard required',
      stakeBack: { user: alice, amount: 50 },
      stakeOppose: { user: bob, amount: 50 },
      ps: {
        mode: 'ONLINE',
        console_type: 'PS5',
        game_title: 'EA Sports FC 25',
        game_edition: 'Standard',
        creator_team: 'Chelsea',
        creator_ea_id: 'AliceFC25',
        opponent: bob,
        opponent_team: 'Liverpool',
        opponent_ea_id: 'BobChallengeNG',
        accepted: true,
      },
    },
    {
      key: 'ps-nba-open',
      title: 'PS NBA 2K25 challenge — open slot',
      description: 'Looking for opponent. Local or online.',
      category: 'SPORTS',
      country: 'US',
      creator: bob,
      days: 5,
      publicly_verifiable: false,
      stakeBack: { user: bob, amount: 35 },
      ps: {
        mode: 'ONLINE',
        console_type: 'PS5',
        game_title: 'NBA 2K25',
        creator_team: 'Lakers',
        creator_ea_id: 'Bob2K',
        accepted: false,
      },
    },
    {
      key: 'settled-epl',
      title: '[Settled] Did Arsenal beat Tottenham last derby?',
      description: 'Resolved demo market for wallet / history testing.',
      category: 'SPORTS',
      country: 'GB',
      creator: farid,
      status: 'RESOLVED',
      stakeBack: { user: farid, amount: 40 },
      stakeOppose: { user: jake, amount: 40 },
      settled: { winning_side: 'BACK', resolvedDaysAgo: 5 },
    },
    {
      key: 'settled-crypto',
      title: '[Settled] Did ETH flip SOL market cap last week?',
      description: 'Demo loss market for oppose winners.',
      category: 'CRYPTO',
      country: 'US',
      creator: alice,
      status: 'RESOLVED',
      stakeBack: { user: alice, amount: 25 },
      stakeOppose: { user: eva, amount: 25 },
      settled: { winning_side: 'OPPOSE', resolvedDaysAgo: 3 },
    },
    {
      key: 'dev-featured',
      title: 'Will Meggram hit 1k demo stakes this sprint?',
      description: 'Internal meta market for Dev account testing.',
      category: 'PUBLIC_ISSUES',
      country: 'US',
      creator: dev,
      is_featured: true,
      days: 14,
      stakeBack: { user: dev, amount: 20 },
      stakeOppose: { user: ivy, amount: 10 },
      comments: [
        { user: diego, content: 'Shipping features daily — I am on BACK.', stance: 'BACK' },
        { user: gina, content: 'Depends on seed quality 😉', stance: 'SPECTATOR' },
      ],
      insight: true,
    },
    {
      key: 'dispute-ready',
      title: 'Local match: Jake vs Bob — score dispute demo',
      description: 'Both claimed different scores. Open dispute fixture.',
      category: 'SPORTS',
      country: 'GB',
      creator: jake,
      status: 'DISPUTED',
      days: 1,
      publicly_verifiable: false,
      verification_note: 'Match recording / screenshot',
      stakeBack: { user: jake, amount: 30 },
      stakeOppose: { user: bob, amount: 30 },
      ps: {
        mode: 'LOCAL',
        console_type: 'PS5',
        game_title: 'EA Sports FC 25',
        creator_team: 'Arsenal',
        creator_ea_id: 'JakeLocal',
        opponent: bob,
        opponent_team: 'Man City',
        opponent_ea_id: 'BobLocal',
        accepted: true,
      },
    },
  ];

  const createdBets: Record<string, string> = {};

  for (const m of markets) {
    const existing = await prisma.bet.findFirst({
      where: { title: m.title },
      select: { id: true },
    });
    if (existing) {
      createdBets[m.key] = existing.id;
      continue;
    }

    const back = Number(m.stakeBack?.amount ?? 0);
    const oppose = Number(m.stakeOppose?.amount ?? 0);
    const matched = Math.min(back, oppose);
    const total = back + oppose;

    const bet = await prisma.bet.create({
      data: {
        title: m.title,
        description: m.description,
        category: m.category,
        country: m.country,
        creator_id: m.creator.id,
        status: m.status ?? 'ACTIVE',
        bet_type: m.bet_type ?? 'BINARY',
        is_private: m.is_private ?? false,
        is_featured: m.is_featured ?? false,
        publicly_verifiable: m.publicly_verifiable ?? true,
        verification_note: m.verification_note,
        deadline: m.deadline ?? daysFromNow(m.days ?? 14),
        total_pool: total,
        back_pool: back,
        oppose_pool: oppose,
        matched_pool: matched,
        unmatched_pool: Math.abs(back - oppose),
        escrow_status: m.settled ? 'RELEASED' : 'LOCKED',
        winning_side: m.settled?.winning_side,
        resolved_at: m.settled ? daysAgo(m.settled.resolvedDaysAgo) : undefined,
        payout_pool: m.settled ? matched * 2 * 0.9 : 0,
        commission_amount: m.settled ? matched * 2 * 0.1 : 0,
        ps_mode: m.ps?.mode,
        console_type: m.ps?.console_type,
        game_title: m.ps?.game_title,
        game_edition: m.ps?.game_edition,
        creator_team: m.ps?.creator_team,
        creator_ea_id: m.ps?.creator_ea_id,
        opponent_team: m.ps?.opponent_team,
        opponent_ea_id: m.ps?.opponent_ea_id,
        accepted_at: m.ps?.accepted ? daysAgo(1) : undefined,
        score_deadline_at: m.ps?.accepted ? daysFromNow(1) : undefined,
        invite_code: m.is_private ? `PRIV-${m.key.slice(0, 6).toUpperCase()}` : undefined,
      },
    });

    createdBets[m.key] = bet.id;

    let outcomeIds: string[] = [];
    if (m.outcomes?.length) {
      for (const title of m.outcomes) {
        const o = await prisma.betOutcome.create({
          data: { bet_id: bet.id, title, pool: title === m.outcomes[0] ? back : 0 },
        });
        outcomeIds.push(o.id);
      }
    }

    if (m.stakeBack) {
      await prisma.betParticipant.create({
        data: {
          bet_id: bet.id,
          user_id: m.stakeBack.user.id,
          side: m.bet_type === 'CUSTOM' ? 'BACK' : 'BACK',
          stake: m.stakeBack.amount,
          matched_stake: matched > 0 ? Math.min(m.stakeBack.amount, matched) : 0,
          unmatched_stake: Math.max(0, m.stakeBack.amount - matched),
          match_status: matched >= m.stakeBack.amount ? 'MATCHED' : matched > 0 ? 'PARTIAL' : 'UNMATCHED',
          outcome_id: outcomeIds[0],
          is_winner: m.settled ? m.settled.winning_side === 'BACK' : undefined,
          payout_status: m.settled
            ? m.settled.winning_side === 'BACK'
              ? 'PAID'
              : 'LOST'
            : 'PENDING',
          net_payout:
            m.settled && m.settled.winning_side === 'BACK' ? matched * 2 * 0.9 : 0,
        },
      });
    }

    if (m.stakeOppose) {
      await prisma.betParticipant.create({
        data: {
          bet_id: bet.id,
          user_id: m.stakeOppose.user.id,
          side: 'OPPOSE',
          stake: m.stakeOppose.amount,
          matched_stake: matched > 0 ? Math.min(m.stakeOppose.amount, matched) : 0,
          unmatched_stake: Math.max(0, m.stakeOppose.amount - matched),
          match_status: matched >= m.stakeOppose.amount ? 'MATCHED' : matched > 0 ? 'PARTIAL' : 'UNMATCHED',
          is_winner: m.settled ? m.settled.winning_side === 'OPPOSE' : undefined,
          payout_status: m.settled
            ? m.settled.winning_side === 'OPPOSE'
              ? 'PAID'
              : 'LOST'
            : 'PENDING',
          net_payout:
            m.settled && m.settled.winning_side === 'OPPOSE' ? matched * 2 * 0.9 : 0,
        },
      });
    }

    for (const c of m.comments ?? []) {
      await prisma.betComment.create({
        data: {
          bet_id: bet.id,
          author_id: c.user.id,
          content: c.content,
          stance: c.stance ?? 'SPECTATOR',
        },
      });
    }

    if (m.insight) {
      await prisma.betAiInsight.create({
        data: {
          bet_id: bet.id,
          topic: m.title,
          summary:
            'Demo MEG insight: balanced market with moderate uncertainty. Check public sources before sizing your stake.',
          suggested_stance: 'NEUTRAL',
          confidence_score: 0.68,
          risk_level: 'MODERATE',
          key_factors: ['Public data available', 'Liquidity forming', 'Deadline approaching'],
          market_sentiment: { bullish: 0.48, bearish: 0.42, neutral: 0.1 },
          sources: [{ name: 'Demo source', url: 'https://example.com' }],
        },
      });
    }

    if (m.key === 'dispute-ready') {
      await prisma.betDispute.create({
        data: {
          bet_id: bet.id,
          creator_id: jake.id,
          reason: 'SCORE_MISMATCH',
          description: 'Jake claims 3-1, Bob claims 2-2. Need admin review of screenshots.',
          evidence_url: 'https://example.com/demo-evidence.png',
          status: 'OPEN',
        },
      });
      await prisma.gamingMatchCheck.create({
        data: {
          bet_id: bet.id,
          player_id: jake.id,
          platform: 'PLAYSTATION',
          gamertag: 'JakeLocal',
          my_score: 3,
          opponent_score: 1,
          proof_url: 'https://example.com/jake-score.png',
        },
      });
      await prisma.gamingMatchCheck.create({
        data: {
          bet_id: bet.id,
          player_id: bob.id,
          platform: 'PLAYSTATION',
          gamertag: 'BobLocal',
          my_score: 2,
          opponent_score: 2,
          proof_url: 'https://example.com/bob-score.png',
        },
      });
    }

    console.log('  bet:', m.title);
  }

  return createdBets;
}

async function seedSocial(users: Record<string, UserRow>) {
  const list = Object.values(users);
  // Follow graph: each user follows a few others
  for (let i = 0; i < list.length; i++) {
    for (const offset of [1, 2, 3, 5]) {
      const target = list[(i + offset) % list.length];
      if (target.id === list[i].id) continue;
      await prisma.userFollow.upsert({
        where: {
          follower_id_following_id: {
            follower_id: list[i].id,
            following_id: target.id,
          },
        },
        create: { follower_id: list[i].id, following_id: target.id },
        update: {},
      });
    }
  }

  const posts = [
    {
      author: users['diego@meggram.test'],
      title: 'Game night vibes',
      content: 'Just stacked a PS challenge on Meggram. Who wants next?',
      location_tag: 'Lagos',
    },
    {
      author: users['gina@meggram.test'],
      title: 'Research tip',
      content: 'Always open Ask Meg before a politics market. Context > gut feel.',
      location_tag: 'Toronto',
    },
    {
      author: users['alice@meggram.test'],
      title: 'BTC watch',
      content: 'Watching the $100k close market. Liquidity looking healthy.',
      location_tag: 'NYC',
    },
    {
      author: users['farid@meggram.test'],
      title: 'AFCON energy',
      content: 'Nigeria market heating up. Stake sized, emotion managed.',
      location_tag: 'Abuja',
    },
    {
      author: users['eva@meggram.test'],
      title: 'Box office weekend',
      content: 'New trailer dropped — my $1B market just got spicy.',
      location_tag: 'LA',
    },
    {
      author: users['dev@meggram.test'],
      title: 'Welcome testers',
      content: 'Demo seed is live. Try Home → bets, Social feed, Wallet, Ask Meg, and a PS challenge.',
      location_tag: 'Local',
    },
  ];

  for (const p of posts) {
    const existing = await prisma.postCommunity.findFirst({
      where: { author_id: p.author.id, title: p.title },
    });
    if (existing) continue;

    const post = await prisma.postCommunity.create({
      data: {
        author_id: p.author.id,
        title: p.title,
        content: p.content,
        location_tag: p.location_tag,
      },
    });

    // likes + comments from other users
    const likers = list.filter((u) => u.id !== p.author.id).slice(0, 4);
    for (const u of likers) {
      await prisma.postLike.create({
        data: { post_id: post.id, user_id: u.id },
      });
    }
    await prisma.comment.create({
      data: {
        post_id: post.id,
        author_id: likers[0]?.id ?? p.author.id,
        content: 'Fire take 🔥 — locking this in.',
      },
    });
    console.log('  post:', p.title);
  }

  // Reviews
  await prisma.userReview.createMany({
    data: [
      {
        author_id: users['alice@meggram.test'].id,
        user_id: users['bob@meggram.test'].id,
        rating: 5,
        comment: 'Clean PS match, fast settlement.',
      },
      {
        author_id: users['bob@meggram.test'].id,
        user_id: users['alice@meggram.test'].id,
        rating: 5,
        comment: 'Great counterparty.',
      },
      {
        author_id: users['gina@meggram.test'].id,
        user_id: users['hassan@meggram.test'].id,
        rating: 4,
        comment: 'Whale but fair.',
      },
    ],
    skipDuplicates: true,
  }).catch(() => undefined);
}

async function seedChat(
  users: Record<string, UserRow>,
  bets: Record<string, string>,
) {
  const alice = users['alice@meggram.test'];
  const bob = users['bob@meggram.test'];
  const diego = users['diego@meggram.test'];

  // DM conversation
  let dm = await prisma.conversation.findFirst({
    where: {
      betId: null,
      participants: { some: { userId: alice.id } },
      AND: { participants: { some: { userId: diego.id } } },
    },
  });
  if (!dm) {
    dm = await prisma.conversation.create({
      data: {
        participants: {
          create: [{ userId: alice.id }, { userId: diego.id }],
        },
        messages: {
          create: [
            {
              senderId: diego.id,
              text: 'Hey Alice — saw your BBQ private bet. Can I get an invite?',
              status: MessageStatus.READ,
            },
            {
              senderId: alice.id,
              text: 'Invite code is in the market. Bring sauce evidence 😂',
              status: MessageStatus.DELIVERED,
            },
          ],
        },
      },
    });
    console.log('  dm conversation:', dm.id);
  }

  // Bet chat for PS match
  const psBetId = bets['ps-fc25-online'];
  if (psBetId) {
    const existing = await prisma.conversation.findFirst({ where: { betId: psBetId } });
    if (!existing) {
      await prisma.conversation.create({
        data: {
          betId: psBetId,
          participants: {
            create: [{ userId: alice.id }, { userId: bob.id }],
          },
          messages: {
            create: [
              {
                senderId: alice.id,
                text: 'Lobby ready — Chelsea kit tonight.',
                status: MessageStatus.READ,
              },
              {
                senderId: bob.id,
                text: 'On my way. Remember score screenshots after FT.',
                status: MessageStatus.DELIVERED,
              },
              {
                senderId: alice.id,
                text: 'Bet chat locked. Good luck!',
                status: MessageStatus.SENT,
              },
            ],
          },
        },
      });
      console.log('  bet chat for PS FC25');
    }
  }
}

async function seedNotifications(users: Record<string, UserRow>) {
  const event =
    (await prisma.notificationEvent.findFirst({ where: { type: 'DEMO_SEED' } })) ??
    (await prisma.notificationEvent.create({
      data: { type: 'DEMO_SEED', text: 'Demo seed notifications', status: 1 },
    }));

  const receivers = [
    users['dev@meggram.test'],
    users['alice@meggram.test'],
    users['ivy@meggram.test'],
  ];

  for (const r of receivers) {
    const count = await prisma.notification.count({
      where: { receiver_id: r.id, notification_event_id: event.id },
    });
    if (count > 0) continue;
    await prisma.notification.create({
      data: {
        receiver_id: r.id,
        sender_id: users['bob@meggram.test'].id,
        notification_event_id: event.id,
        status: 1,
      },
    });
  }
  console.log('  notifications for', receivers.map((u) => u.username).join(', '));
}

async function main() {
  console.log('Meggram demo seed starting…');
  const passwordHash = await bcrypt.hash(PASSWORD, SALT_ROUNDS);

  await ensureFeeConfig();
  await ensureGamingForms();

  const users: Record<string, UserRow> = {};
  for (const demo of DEMO_USERS) {
    const u = await upsertUser(demo, passwordHash);
    users[demo.email] = u;
    console.log('  user:', demo.email, `(${demo.kyc_status}, ₦${demo.balance})`);
  }

  console.log('Seeding bets…');
  const bets = await seedBets(users);

  console.log('Seeding social…');
  await seedSocial(users);

  console.log('Seeding chat…');
  await seedChat(users, bets);

  console.log('Seeding notifications…');
  await seedNotifications(users);

  const counts = {
    users: await prisma.user.count(),
    bets: await prisma.bet.count(),
    participants: await prisma.betParticipant.count(),
    posts: await prisma.postCommunity.count(),
    follows: await prisma.userFollow.count(),
    conversations: await prisma.conversation.count(),
    messages: await prisma.message.count(),
    forms: await prisma.gamingGameForm.count(),
    disputes: await prisma.betDispute.count(),
  };

  console.log('\nCounts:', counts);
  console.log('\nLogin with any demo account / Password123!');
  console.log('  Suggested: alice@meggram.test, bob@meggram.test, dev@meggram.test');
  console.log('Done.');
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
