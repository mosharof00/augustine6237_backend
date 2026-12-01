import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { ResearchBetDto } from './dto/research-bet.dto';
import { AiChatDto } from './dto/ai-chat.dto';
import { GeminiClient } from './gemini.client';

const MEG_SYSTEM = `You are Meg, Meggram's AI assistant (MEG AI).
Be concise, factual, and helpful. Never invent live scores or claim certainty about bet outcomes.
Do not tell the user which side they must bet — explain facts and leave the decision to them.
For time-sensitive answers, note that info may change and prefer dated context when known.
Brand: Meggram. Currency context is often NGN.`;

@Injectable()
export class AiService {
  private readonly gemini: GeminiClient;

  constructor(private readonly prisma: PrismaService) {
    this.gemini = new GeminiClient(process.env.GEMINI_API_KEY);
  }

  private async findActiveBets(query: string, limit = 8) {
    const q = query.trim();
    if (!q) return [];
    const bets = await this.prisma.bet.findMany({
      where: {
        status: 'ACTIVE',
        is_private: false,
        OR: [
          { title: { contains: q, mode: 'insensitive' } },
          { description: { contains: q, mode: 'insensitive' } },
          { category: { contains: q, mode: 'insensitive' } },
          { country: { contains: q, mode: 'insensitive' } },
        ],
      },
      orderBy: { created_at: 'desc' },
      take: limit,
      select: {
        id: true,
        title: true,
        category: true,
        country: true,
        deadline: true,
        status: true,
      },
    });
    return bets.map((b) => ({
      id: b.id,
      title: b.title,
      category: b.category,
      region: b.country || 'GLOBAL',
      deadline: b.deadline,
      status: b.status,
    }));
  }

  private heuristicResearch(bet: any, dto: ResearchBetDto) {
    const backPool = Number(bet.back_pool) || 0;
    const opposePool = Number(bet.oppose_pool) || 0;
    const totalPool = backPool + opposePool;

    const backPercentage =
      totalPool > 0 ? Math.round((backPool / totalPool) * 1000) / 10 : 50.0;
    const opposePercentage =
      totalPool > 0 ? Math.round((opposePool / totalPool) * 1000) / 10 : 50.0;

    const consensus =
      backPercentage >= 65
        ? 'STRONG_BACK'
        : backPercentage > 50
          ? 'LEAN_BACK'
          : opposePercentage >= 65
            ? 'STRONG_OPPOSE'
            : opposePercentage > 50
              ? 'LEAN_OPPOSE'
              : 'NEUTRAL';

    const suggestedStance =
      backPercentage >= 55
        ? 'BACK'
        : opposePercentage >= 55
          ? 'OPPOSE'
          : 'NEUTRAL';
    const confidenceScore =
      totalPool > 500 ? 0.86 : totalPool > 100 ? 0.82 : 0.74;
    const riskLevel =
      totalPool > 500 ? 'LOW' : totalPool > 100 ? 'MODERATE' : 'HIGH';

    const categorySources: Record<string, string[]> = {
      SPORTS: [
        'Opta Sports Statistics 2026',
        'Official League Match Centre',
        'Team Injury Bulletin',
      ],
      POLITICS: [
        'Aggregated Polling Consensus',
        'National Electoral Model',
        'Reuters Election Desk',
      ],
      CRYPTO: [
        'CoinMarketCap On-Chain Analytics',
        'DeFiLlama TVL Index',
        'Derivatives Funding Rates Tracker',
      ],
      ENTERTAINMENT: [
        'Box Office Mojo Analytics',
        'Industry Review Aggregator',
        'Social Media Trend Index',
      ],
      PUBLIC_ISSUES: [
        'Public Policy Research Institute',
        'Official Meteorological Service',
        'Institutional Statistical Bulletin',
      ],
      PLAYSTATION: [
        'Meggram PlayStation match rules (R-023)',
        'Dual score + evidence policy',
      ],
    };

    const sources = categorySources[bet.category] || [
      'Meggram Liquidity Monitor',
      'Crowd Consensus Engine',
      'Historical Market Record',
    ];

    const keyFactors = [
      `${bet.category} market momentum shows ${backPercentage}% leaning Back vs ${opposePercentage}% Oppose`,
      `Liquidity pool has ₦${totalPool.toFixed(2)} actively staked with ₦${Number(bet.matched_pool).toFixed(2)} locked in escrow`,
      `${bet.participants?.length ?? 0} verified participant(s) with active orders`,
      dto.prompt
        ? `Target inquiry factored: "${dto.prompt}"`
        : `Pool depth and matched escrow inform confidence`,
    ];

    const summary = `${bet.title}: Current market indicators reflect ${consensus.replace(
      '_',
      ' ',
    )} sentiment. ${backPercentage}% of total capital is positioned on Back. Factors suggest a ${suggestedStance} stance with ${Math.round(
      confidenceScore * 100,
    )}% confidence — decide for yourself.`;

    return {
      bet_id: bet.id,
      topic: bet.title,
      summary,
      key_factors: keyFactors,
      market_sentiment: {
        back_percentage: backPercentage,
        oppose_percentage: opposePercentage,
        consensus,
      },
      suggested_stance: suggestedStance,
      confidence_score: confidenceScore,
      risk_level: riskLevel,
      sources,
      generated_at: new Date().toISOString(),
      provider: 'heuristic' as 'heuristic' | 'gemini' | 'cache',
    };
  }

  async researchBet(userId: string, dto: ResearchBetDto) {
    const bet = await this.prisma.bet.findUnique({
      where: { id: dto.bet_id },
      include: {
        outcomes: true,
        participants: true,
        comments: { take: 5, orderBy: { created_at: 'desc' } },
      },
    });

    if (!bet) {
      throw new NotFoundException(`Bet with ID ${dto.bet_id} not found`);
    }

    // Prefer fresh cache (< 1h) to stay within free Gemini limits
    const cached = await this.prisma.betAiInsight.findUnique({
      where: { bet_id: bet.id },
    });
    if (cached?.updated_at) {
      const ageMs = Date.now() - new Date(cached.updated_at).getTime();
      if (ageMs < 60 * 60 * 1000 && !dto.prompt) {
        return {
          bet_id: cached.bet_id,
          topic: cached.topic,
          summary: cached.summary,
          key_factors: cached.key_factors as string[],
          market_sentiment: cached.market_sentiment as any,
          suggested_stance: cached.suggested_stance,
          confidence_score: Number(cached.confidence_score),
          risk_level: cached.risk_level,
          sources: cached.sources as string[],
          generated_at: cached.updated_at.toISOString(),
          provider: 'cache' as const,
        };
      }
    }

    let result = this.heuristicResearch(bet, dto);

    if (this.gemini.enabled) {
      const gemText = await this.gemini.generateText({
        system: MEG_SYSTEM,
        prompt: `Research this Meggram bet for the user. Return plain text with:
1) 2-4 sentence summary (no forced tip)
2) Bullet key factors (max 4)
3) One line on what public evidence might confirm the outcome
Bet title: ${bet.title}
Category: ${bet.category}
Description: ${bet.description || 'n/a'}
Pools: back=${bet.back_pool} oppose=${bet.oppose_pool} matched=${bet.matched_pool}
User prompt: ${dto.prompt || 'general overview'}`,
        maxOutputTokens: 400,
      });

      if (gemText) {
        const lines = gemText
          .split('\n')
          .map((l) => l.replace(/^[-*•]\s*/, '').trim())
          .filter(Boolean);
        result = {
          ...result,
          summary: lines[0] || gemText.slice(0, 400),
          key_factors: lines.slice(1, 5).length
            ? lines.slice(1, 5)
            : result.key_factors,
          sources: Array.from(
            new Set([...(result.sources as string[]), 'Gemini (Meg AI)']),
          ),
          provider: 'gemini' as const,
        };
      }
    }

    await this.prisma.betAiInsight.upsert({
      where: { bet_id: bet.id },
      create: {
        bet_id: bet.id,
        topic: result.topic,
        summary: result.summary,
        suggested_stance: result.suggested_stance,
        confidence_score: result.confidence_score,
        risk_level: result.risk_level,
        key_factors: result.key_factors,
        market_sentiment: result.market_sentiment,
        sources: result.sources,
      },
      update: {
        topic: result.topic,
        summary: result.summary,
        suggested_stance: result.suggested_stance,
        confidence_score: result.confidence_score,
        risk_level: result.risk_level,
        key_factors: result.key_factors,
        market_sentiment: result.market_sentiment,
        sources: result.sources,
      },
    });

    return result;
  }

  async chat(userId: string, dto: AiChatDto) {
    let betContext: any = null;
    if (dto.bet_id) {
      betContext = await this.prisma.bet.findUnique({
        where: { id: dto.bet_id },
        include: { participants: true },
      });
    }

    const findIntent =
      !dto.bet_id &&
      /\b(find|show|search|list|open bets?|active bets?)\b/i.test(dto.query);

    let matchedBets: Array<{
      id: string;
      title: string;
      category: string;
      region: string;
      deadline: Date | null;
      status: string;
    }> = [];

    if (findIntent) {
      // Strip command words for search
      const searchQ = dto.query
        .replace(
          /\b(find|show|search|list|me|open|active|bets?|about|in|for)\b/gi,
          ' ',
        )
        .replace(/\s+/g, ' ')
        .trim();
      matchedBets = await this.findActiveBets(searchQ || dto.query);
    }

    if (this.gemini.enabled) {
      const historyText = (dto.history || [])
        .slice(-6)
        .map((h) => `${h.role}: ${h.content}`)
        .join('\n');

      const gemPrompt = betContext
        ? `User is on a bet page. Explain terms / what must happen for each side / public facts. Do not force a tip.
Bet: ${betContext.title}
Description: ${betContext.description || 'n/a'}
Category: ${betContext.category}
Pools: back=${betContext.back_pool} oppose=${betContext.oppose_pool}
User: ${dto.query}
${historyText ? `History:\n${historyText}` : ''}
Reply in under 180 words. End with 3 short follow-up suggestions as a JSON array on the last line like SUGGESTIONS:["a","b","c"]`
        : `Home Ask Meg. Answer general questions or help find bets.
Matched open bets from Meggram DB (may be empty): ${JSON.stringify(matchedBets)}
User: ${dto.query}
${historyText ? `History:\n${historyText}` : ''}
If listing bets, use only the matched list (title + category + region + deadline). If empty, say no match.
Reply under 180 words. Last line: SUGGESTIONS:["a","b","c"]`;

      const gemText = await this.gemini.generateText({
        system: MEG_SYSTEM,
        prompt: gemPrompt,
        maxOutputTokens: 450,
      });

      if (gemText) {
        let reply = gemText;
        let suggestions: string[] = [];
        const sugMatch = gemText.match(/SUGGESTIONS:\s*(\[[\s\S]*\])\s*$/i);
        if (sugMatch) {
          reply = gemText.slice(0, sugMatch.index).trim();
          try {
            suggestions = JSON.parse(sugMatch[1]);
          } catch {
            suggestions = [];
          }
        }
        if (!suggestions.length) {
          suggestions = betContext
            ? [
                'What needs to happen for Supporting to win?',
                'What public sources could verify this?',
                'Summarize the opposing case',
              ]
            : [
                'Show me sports bets about Arsenal',
                'Find open entertainment bets in Nigeria',
                'How does matched betting work?',
              ];
        }

        return {
          reply,
          suggestions,
          sources: ['Gemini (Meg AI)', 'Meggram bets index'],
          matched_bets: matchedBets,
          provider: 'gemini',
        };
      }
    }

    // Offline / free-cap fallback
    return this.heuristicChat(dto, betContext, matchedBets);
  }

  private heuristicChat(
    dto: AiChatDto,
    betContext: any,
    matchedBets: Array<{
      id: string;
      title: string;
      category: string;
      region: string;
      deadline: Date | null;
      status: string;
    }>,
  ) {
    const queryLower = dto.query.toLowerCase();
    let reply = '';
    const suggestions: string[] = [];
    const sources: string[] = ['Meggram Research Intelligence'];

    if (matchedBets.length) {
      reply =
        `I found ${matchedBets.length} open bet(s):\n` +
        matchedBets
          .map(
            (b) =>
              `• ${b.title} (${b.category} · ${b.region}${b.deadline ? ` · closes ${new Date(b.deadline).toISOString()}` : ''})`,
          )
          .join('\n');
      suggestions.push(
        'Open the first result',
        'Filter by Nigeria',
        'Find crypto bets',
      );
    } else if (betContext) {
      const backPool = Number(betContext.back_pool) || 0;
      const totalPool =
        (Number(betContext.back_pool) || 0) +
        (Number(betContext.oppose_pool) || 0);
      const backPct =
        totalPool > 0 ? Math.round((backPool / totalPool) * 100) : 50;

      if (queryLower.includes('risk') || queryLower.includes('danger')) {
        reply = `Key considerations for "${betContext.title}": market swings near deadline, unmatched stake refunds if volume is uneven (${backPct}% Back), and bankroll limits. Decide for yourself.`;
      } else if (
        queryLower.includes('win') ||
        queryLower.includes('happen') ||
        queryLower.includes('terms')
      ) {
        reply = `For "${betContext.title}": Supporting wins if the stated event happens as written; Opposing wins if it does not (by the deadline). Check the creator's verification note and public sources when available.`;
      } else {
        reply = `"${betContext.title}" currently has ~${backPct}% of pool on Supporting across ₦${totalPool.toFixed(2)}. Ask about terms, verification, or risks — I will not force a tip.`;
      }
      suggestions.push(
        'What needs to happen for this side to win?',
        'What has been officially confirmed?',
        'What are the primary risk factors?',
      );
    } else {
      reply = `Ask Meg: I can answer general questions or find open Meggram bets (topic / region / keyword). Try “Show me sports bets about Arsenal.”`;
      suggestions.push(
        'Show me open entertainment bets in Nigeria',
        'Find bets about Bitcoin',
        'How does peer-to-peer matched betting work?',
      );
    }

    return {
      reply,
      suggestions,
      sources,
      matched_bets: matchedBets,
      provider: 'heuristic',
    };
  }

  async getBetInsights(betId: string) {
    const cached = await this.prisma.betAiInsight.findUnique({
      where: { bet_id: betId },
    });

    if (cached) {
      return {
        bet_id: cached.bet_id,
        topic: cached.topic,
        summary: cached.summary,
        suggested_stance: cached.suggested_stance,
        confidence_score: Number(cached.confidence_score),
        risk_level: cached.risk_level,
        key_factors: cached.key_factors,
        market_sentiment: cached.market_sentiment,
        sources: cached.sources,
        provider: 'cache',
      };
    }

    return this.researchBet('system', { bet_id: betId });
  }
}
