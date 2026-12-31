import { randomUUID } from 'node:crypto';
import type { VercelRequest, VercelResponse } from '@vercel/node';
import type { AnalyseResponse } from '../shared/api.ts';
import type { Message, Session } from '../shared/types.ts';
import { getSessionByToken, saveSession } from './_lib/firebase.js';
import { analyseMessages } from './_lib/gemini.js';
import { checkDistributedRateLimit } from './_lib/rateLimit.js';
import { exceedsMaxInput, MAX_INPUT_CHARS } from './_lib/sanitize.js';
import { AnalyseRequestSchema } from './_lib/schema.js';
import { mergeContradictions, verifyRequirements } from './_lib/verify.js';

const DEMO_RATE_LIMIT_MAX = 20;
const DEMO_RATE_WINDOW_MS = 10 * 60_000;
const demoIpHits = new Map<string, { count: number; resetAt: number }>();

function allowDemoIp(ip: string): boolean {
  const now = Date.now();
  const entry = demoIpHits.get(ip);
  if (!entry || now > entry.resetAt) {
    demoIpHits.set(ip, { count: 1, resetAt: now + DEMO_RATE_WINDOW_MS });
    return true;
  }
  if (entry.count >= DEMO_RATE_LIMIT_MAX) return false;
  entry.count += 1;
  return true;
}

function parseRequestBody(body: unknown): unknown {
  if (typeof body === 'string') {
    try {
      return JSON.parse(body);
    } catch {
      return null;
    }
  }
  return body;
}

export default async function handler(
  req: VercelRequest,
  res: VercelResponse,
): Promise<void> {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method Not Allowed' });
    return;
  }

  const rawBody = parseRequestBody(req.body);
  if (
    rawBody &&
    typeof rawBody === 'object' &&
    'text' in rawBody &&
    typeof (rawBody as { text?: unknown }).text === 'string' &&
    exceedsMaxInput((rawBody as { text: string }).text)
  ) {
    res.status(413).json({
      error: `Message text exceeds maximum length of ${MAX_INPUT_CHARS} characters.`,
    });
    return;
  }

  const parsedBody = AnalyseRequestSchema.safeParse(rawBody);
  if (!parsedBody.success) {
    const message = parsedBody.error.issues
      .map((issue) => issue.message)
      .join('; ');
    res.status(400).json({ error: message || 'Invalid request body' });
    return;
  }

  const { token, text } = parsedBody.data;

  try {
    // Allow live Gemini API testing on demo tokens (rate-limited across instances, stateless)
    if (token === 'demo-intake' || token === 'demo-workspace' || token.startsWith('demo-')) {
      const forwarded = req.headers?.['x-forwarded-for'];
      const ip =
        (typeof forwarded === 'string' ? forwarded.split(',')[0]?.trim() : null) ||
        req.socket?.remoteAddress ||
        'unknown';
      const rl = await checkDistributedRateLimit(
        `analyse-demo:${ip}`,
        DEMO_RATE_LIMIT_MAX,
        DEMO_RATE_WINDOW_MS,
      );
      if (!rl.allowed || !allowDemoIp(ip)) {
        res.status(429).json({
          error: `Demo AI rate limit reached (max ${DEMO_RATE_LIMIT_MAX} analyses per 10 minutes). Please retry at ${new Date(rl.resetAt).toLocaleTimeString()}.`,
          resetAt: rl.resetAt,
        });
        return;
      }

      const demoMessage: Message = {
        id: randomUUID(),
        from: 'client',
        text,
      };
      const messages = [demoMessage];
      const analysed = await analyseMessages(messages, []);
      const verified = verifyRequirements(analysed, messages);
      const demoSession: Session = {
        id: token,
        ownerUid: 'demo',
        stage: 'intake',
        messages,
        requirements: verified,
        tasks: [],
      };
      res.status(200).json({ session: demoSession, liveAi: true } as AnalyseResponse & {
        liveAi: boolean;
      });
      return;
    }

    const lookup = await getSessionByToken(token);
    if (!lookup) {
      res.status(404).json({ error: 'Session not found' });
      return;
    }
    if (String(lookup.role) === 'progress') {
      res.status(403).json({ error: 'Forbidden: read-only progress token' });
      return;
    }

    const roleFrom = lookup.role === 'workspace' ? 'freelancer' : 'client';
    const lastMsg = lookup.session.messages[lookup.session.messages.length - 1];
    // Idempotency: ignore accidental duplicate submissions of the exact latest message
    if (lastMsg && lastMsg.from === roleFrom && lastMsg.text.trim() === text.trim()) {
      res.status(200).json({ session: lookup.session, duplicate: true } as AnalyseResponse & {
        duplicate: boolean;
      });
      return;
    }

    const newMessage: Message = {
      id: randomUUID(),
      from: roleFrom,
      text,
    };

    const updatedMessages = [...lookup.session.messages, newMessage];
    const analysedRequirements = await analyseMessages(
      updatedMessages,
      lookup.session.requirements,
    );
    const verifiedRequirements = verifyRequirements(
      analysedRequirements,
      updatedMessages,
    );
    const updatedRequirements = mergeContradictions(
      lookup.session.requirements,
      verifiedRequirements,
    );

    const updatedSession: Session = {
      ...lookup.session,
      messages: updatedMessages,
      requirements: updatedRequirements,
    };

    await saveSession(updatedSession);

    const response: AnalyseResponse = { session: updatedSession };
    res.status(200).json(response);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Failed to analyse message';
    const statusCode = /validation|json|AI_MODEL/i.test(message) ? 502 : 500;
    res.status(statusCode).json({ error: message });
  }
}
