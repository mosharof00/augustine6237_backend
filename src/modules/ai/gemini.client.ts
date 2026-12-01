import { Logger } from '@nestjs/common';

type GenerateOptions = {
  system?: string;
  prompt: string;
  maxOutputTokens?: number;
};

/**
 * Thin Gemini REST client with free-tier guards (DEC-012 / OQ-AI-001).
 * Key lives only in process.env — never log the key.
 */
export class GeminiClient {
  private readonly logger = new Logger(GeminiClient.name);
  private dayKey = '';
  private dayCount = 0;

  constructor(
    private readonly apiKey: string | undefined,
    private readonly model = process.env.GEMINI_MODEL || 'gemini-2.0-flash',
    private readonly defaultMaxTokens = Number(
      process.env.GEMINI_MAX_OUTPUT_TOKENS || 512,
    ),
    private readonly dailyCap = Number(
      process.env.GEMINI_DAILY_REQUEST_CAP || 80,
    ),
  ) {}

  get enabled() {
    return Boolean(this.apiKey && this.apiKey.trim().length > 8);
  }

  private bumpDayCounter() {
    const today = new Date().toISOString().slice(0, 10);
    if (this.dayKey !== today) {
      this.dayKey = today;
      this.dayCount = 0;
    }
    this.dayCount += 1;
    return this.dayCount;
  }

  async generateText(opts: GenerateOptions): Promise<string | null> {
    if (!this.enabled) return null;

    const count = this.bumpDayCounter();
    if (count > this.dailyCap) {
      this.logger.warn(
        `Gemini daily request cap reached (${this.dailyCap}) — using fallback`,
      );
      return null;
    }

    const maxTokens = Math.min(
      opts.maxOutputTokens ?? this.defaultMaxTokens,
      this.defaultMaxTokens,
    );

    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      this.model,
    )}:generateContent?key=${encodeURIComponent(this.apiKey!)}`;

    const body = {
      systemInstruction: opts.system
        ? { parts: [{ text: opts.system }] }
        : undefined,
      contents: [{ role: 'user', parts: [{ text: opts.prompt }] }],
      generationConfig: {
        maxOutputTokens: maxTokens,
        temperature: 0.4,
      },
    };

    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const errText = await res.text().catch(() => '');
        this.logger.warn(`Gemini HTTP ${res.status}: ${errText.slice(0, 180)}`);
        return null;
      }
      const json = (await res.json()) as any;
      const text =
        json?.candidates?.[0]?.content?.parts
          ?.map((p: any) => p?.text || '')
          .join('')
          ?.trim() || '';
      return text || null;
    } catch (err) {
      this.logger.warn(
        `Gemini request failed: ${err instanceof Error ? err.message : 'unknown'}`,
      );
      return null;
    }
  }
}
