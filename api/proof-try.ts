import type { VercelRequest, VercelResponse } from '@vercel/node';
import { z } from 'zod';
import type { Message, Requirement } from '../shared/types.ts';
import { analyseMessages } from './_lib/gemini.js';
import { checkDistributedRateLimit } from './_lib/rateLimit.js';
import { verifyRequirements } from './_lib/verify.js';

const TRY_MAX_CHARS = 2000;
const TRY_RATE_LIMIT_MAX = 10;
const TRY_RATE_WINDOW_MS = 10 * 60_000;
const ipHits = new Map<string, { count: number; resetAt: number }>();

function allowIp(ip: string): boolean {
  const now = Date.now();
  const entry = ipHits.get(ip);
  if (!entry || now > entry.resetAt) {
    ipHits.set(ip, { count: 1, resetAt: now + TRY_RATE_WINDOW_MS });
    return true;
  }
  if (entry.count >= TRY_RATE_LIMIT_MAX) return false;
  entry.count += 1;
  return true;
}

const BodySchema = z.object({
  text: z.string().trim().min(1).max(TRY_MAX_CHARS),
});

function inferDowngradeReason(req: Requirement, sourceText: string): string | null {
  if (req.status === 'CONFIRMED') return null;
  if (req.status === 'UNVERIFIED') {
    return 'Downgraded to UNVERIFIED: exact quote could not be verified in a client message.';
  }
  if (req.status === 'MISSING') {
    return 'Marked MISSING: omitted from client message (no quote).';
  }
  if (req.status === 'UNCLEAR') {
    if (req.exactQuote && /\b(not|no|don't|without|never|instead of)\b/i.test(sourceText)) {
      return 'Downgraded/held as UNCLEAR: negation or ambiguity detected near quote.';
    }
    return req.clarificationQuestion
      ? `Held as UNCLEAR: ${req.clarificationQuestion}`
      : 'Held as UNCLEAR: ambiguous or subjective wording requires client clarification.';
  }
  return `Status: ${req.status}`;
}

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method Not Allowed' });
    return;
  }

  const forwarded = req.headers?.['x-forwarded-for'];
  const ip =
    (typeof forwarded === 'string' ? forwarded.split(',')[0]?.trim() : null) ||
    req.socket?.remoteAddress ||
    'unknown';

  const rl = await checkDistributedRateLimit(
    `proof-try:${ip}`,
    TRY_RATE_LIMIT_MAX,
    TRY_RATE_WINDOW_MS,
  );
  if (!rl.allowed || !allowIp(ip)) {
    res.status(429).json({
      error: `Rate limit reached (max 10 tests per 10 minutes). Resets at ${rl.resetAt}.`,
      resetAt: rl.resetAt,
    });
    return;
  }

  const parsed = BodySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: `Provide a message between 1 and ${TRY_MAX_CHARS} characters.`,
    });
    return;
  }

  const clientMessage: Message = {
    id: 'proof-try-msg',
    from: 'client',
    text: parsed.data.text,
  };

  try {
    const analysed = await analyseMessages([clientMessage], []);
    const verified = verifyRequirements(analysed, [clientMessage]);
    const results = verified.map((req) => ({
      id: req.id,
      category: req.category,
      value: req.value,
      status: req.status,
      exactQuote: req.exactQuote,
      clarificationQuestion: req.clarificationQuestion,
      downgradeReason: inferDowngradeReason(req, clientMessage.text),
    }));

    res.status(200).json({ results });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'AI verification unavailable';
    res.status(503).json({ error: msg });
  }
}
