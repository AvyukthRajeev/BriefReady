import { randomUUID } from 'node:crypto';
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { z } from 'zod';
import type { AnswerResponse } from '../shared/api.ts';
import type { Message, Requirement, Session } from '../shared/types.ts';
import { getSessionByToken, saveSession } from './_lib/firebase.js';
import { analyseMessages } from './_lib/gemini.js';
import { exceedsMaxInput, MAX_INPUT_CHARS } from './_lib/sanitize.js';
import { mergeContradictions, verifyRequirements } from './_lib/verify.js';

const VAGUE_REPLY_RE = /\b(maybe|not sure|i think|depends|asap|soon)\b/i;

export function isVagueReply(text: string): boolean {
  return VAGUE_REPLY_RE.test(text);
}

const AnswerBodySchema = z.object({
  token: z.string().min(1),
  requirementId: z.string().min(1),
  answer: z.string().optional(),
  deferred: z.boolean().optional(),
});

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  if (
    req.body &&
    typeof req.body === 'object' &&
    'answer' in req.body &&
    typeof (req.body as { answer?: unknown }).answer === 'string' &&
    exceedsMaxInput((req.body as { answer: string }).answer)
  ) {
    return res.status(413).json({
      error: `Answer exceeds maximum length of ${MAX_INPUT_CHARS} characters.`,
    });
  }

  const parsed = AnswerBodySchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid request body' });
  }

  const { token, requirementId, answer, deferred } = parsed.data;

  try {
    const lookup = await getSessionByToken(token);
    if (!lookup) {
      return res.status(404).json({ error: 'Session not found' });
    }
    if (String(lookup.role) === 'progress') {
      return res.status(403).json({ error: 'Forbidden: read-only progress token' });
    }

    const session = lookup.session;
    const isFrozen = Boolean((session as unknown as { frozenScope?: unknown }).frozenScope);

    // If Brief v1 is frozen, never mutate existing requirements — log as a proposed change.
    if (isFrozen && answer && answer.trim().length > 0) {
      const cleanedAnswer = answer.trim();
      const replyMessage: Message = {
        id: randomUUID(),
        from: 'client',
        text: cleanedAnswer,
      };
      const existingProposed = Array.isArray(
        (session as unknown as { proposedChanges?: unknown[] }).proposedChanges,
      )
        ? ((session as unknown as { proposedChanges: unknown[] }).proposedChanges)
        : [];
      const proposedEntry = {
        id: randomUUID(),
        requirementId,
        answer: cleanedAnswer,
        sourceMessageId: replyMessage.id,
        createdAt: new Date().toISOString(),
      };

      const updatedFrozenSession = {
        ...session,
        messages: [...session.messages, replyMessage],
        proposedChanges: [...existingProposed, proposedEntry],
      } as unknown as Session;

      await saveSession(updatedFrozenSession);
      return res.status(200).json({
        session: updatedFrozenSession,
        proposedChange: true,
        message: 'Brief v1 is frozen; saved as a proposed change for freelancer review.',
      });
    }

    let updatedMessages: Message[] = session.messages;
    let updatedRequirements: Requirement[] = session.requirements;

    if (deferred === true) {
      updatedRequirements = session.requirements.map((r) =>
        r.id === requirementId ? { ...r, deferred: true } : r,
      );
    } else if (answer && answer.trim().length > 0) {
      const cleanedAnswer = answer.trim();
      const target = session.requirements.find((r) => r.id === requirementId);
      const replyMessage: Message = {
        id: randomUUID(),
        from: 'client',
        text: target?.clarificationQuestion
          ? `Re: "${target.clarificationQuestion}" — ${cleanedAnswer}`
          : cleanedAnswer,
      };
      updatedMessages = [...session.messages, replyMessage];

      const vague = isVagueReply(cleanedAnswer);

      try {
        const analysed = await analyseMessages(
          updatedMessages,
          session.requirements,
        );
        const verified = mergeContradictions(
          session.requirements,
          verifyRequirements(analysed, updatedMessages),
        );
        // Proof or Ask: vague replies ("maybe", "not sure", "I think", "depends", "ASAP", "soon")
        // must stay UNCLEAR even when AI is available.
        updatedRequirements = vague
          ? verified.map((r) =>
              r.id === requirementId
                ? {
                    ...r,
                    status: 'UNCLEAR',
                    sourceMessageId: replyMessage.id,
                    exactQuote: cleanedAnswer,
                    clarificationQuestion:
                      r.clarificationQuestion ??
                      target?.clarificationQuestion ??
                      'Could you provide a specific, unambiguous answer?',
                    deferred: false,
                  }
                : r,
            )
          : verified;
      } catch {
        // Proof or Ask: on AI failure/timeout, never mark verbatim reply CONFIRMED.
        // Mark CLARIFIED_PENDING_REVIEW (or UNCLEAR if vague) with aiFallback: true
        // until the freelancer explicitly confirms via /api/requirement.
        updatedRequirements = session.requirements.map((r) =>
          r.id === requirementId
            ? {
                ...r,
                value: cleanedAnswer,
                status: vague ? 'UNCLEAR' : 'CLARIFIED_PENDING_REVIEW',
                sourceMessageId: replyMessage.id,
                exactQuote: cleanedAnswer,
                clarificationQuestion: vague
                  ? r.clarificationQuestion ??
                    'Could you provide a specific, unambiguous answer?'
                  : null,
                deferred: false,
                aiFallback: true,
              }
            : r,
        );
      }
    } else {
      return res.status(400).json({ error: 'Provide either answer or deferred: true' });
    }

    const updatedSession: Session = {
      ...session,
      messages: updatedMessages,
      requirements: updatedRequirements,
    };

    await saveSession(updatedSession);
    const response: AnswerResponse = { session: updatedSession };
    return res.status(200).json(response);
  } catch (err) {
    console.error('POST /api/answer error:', err);
    return res.status(500).json({ error: 'Failed to save answer' });
  }
}
