import { randomUUID } from 'node:crypto';
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { z } from 'zod';
import type { AnswerResponse } from '../shared/api.ts';
import type { Message, Requirement, Session } from '../shared/types.ts';
import { getSessionByToken, saveSession } from './_lib/firebase.js';
import { analyseMessages } from './_lib/gemini.js';
import { verifyRequirements } from './_lib/verify.js';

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

    const session = lookup.session;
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

      try {
        const analysed = await analyseMessages(
          updatedMessages,
          session.requirements,
        );
        updatedRequirements = verifyRequirements(analysed, updatedMessages);
      } catch {
        // Fallback: keep existing requirements and record the client's exact answer verbatim
        updatedRequirements = session.requirements.map((r) =>
          r.id === requirementId
            ? {
                ...r,
                value: cleanedAnswer,
                status: 'CONFIRMED',
                sourceMessageId: replyMessage.id,
                exactQuote: cleanedAnswer,
                clarificationQuestion: null,
                deferred: false,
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
