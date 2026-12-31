import { randomUUID } from 'node:crypto';
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { z } from 'zod';
import { getSessionByToken, saveSession } from './_lib/firebase.js';

const ReadbackBodySchema = z.object({
  token: z.string().trim().min(1),
  requirementId: z.string().trim().min(1),
  decision: z.enum(['yes', 'no', 'change']),
  answer: z.string().trim().max(2000).optional(),
  actor: z.string().trim().min(1).max(80).optional(),
});

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method Not Allowed' });
    return;
  }

  const parsed = ReadbackBodySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid read-back payload' });
    return;
  }

  const { token, requirementId, decision, answer, actor } = parsed.data;
  const changedBy = actor || 'client';
  const changedAt = new Date().toISOString();

  if ((decision === 'no' || decision === 'change') && answer && answer.length === 0) {
    res.status(400).json({ error: 'Please provide clarification when selecting No or Change.' });
    return;
  }

  if (token === 'demo-intake' || token === 'demo-workspace') {
    res.status(200).json({
      ok: true,
      requirementId,
      status: decision === 'yes' ? 'CLIENT_CONFIRMED' : 'UNCLEAR',
      lastChangedBy: changedBy,
      lastChangedAt: changedAt,
      answer: answer ?? null,
    });
    return;
  }

  const lookup = await getSessionByToken(token);
  if (!lookup) {
    res.status(404).json({ error: 'Session not found' });
    return;
  }

  if (lookup.role !== 'intake') {
    res.status(403).json({ error: 'Only the client intake token can confirm read-back items.' });
    return;
  }

  const nextMessages = [...lookup.session.messages];
  if (answer && (decision === 'no' || decision === 'change')) {
    nextMessages.push({
      id: randomUUID(),
      from: 'client',
      text: answer,
    });
  }

  const nextRequirements = lookup.session.requirements.map((r) => {
    if (r.id !== requirementId) return r;
    if (decision === 'yes') {
      return {
        ...r,
        status: 'CLIENT_CONFIRMED' as const,
        clarificationQuestion: null,
        lastChangedBy: changedBy,
        lastChangedAt: changedAt,
      };
    }
    return {
      ...r,
      status: 'UNCLEAR' as const,
      value: answer ? `${r.value} (Client note: ${answer})` : r.value,
      lastChangedBy: changedBy,
      lastChangedAt: changedAt,
    };
  });

  const updatedSession = {
    ...lookup.session,
    messages: nextMessages,
    requirements: nextRequirements,
  };
  await saveSession(updatedSession);

  res.status(200).json({
    ok: true,
    session: updatedSession,
    status: decision === 'yes' ? 'CLIENT_CONFIRMED' : 'UNCLEAR',
    lastChangedBy: changedBy,
    lastChangedAt: changedAt,
  });
}
