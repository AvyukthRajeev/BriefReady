import type { VercelRequest, VercelResponse } from '@vercel/node';
import { getSessionByToken, saveSession } from './_lib/firebase.js';

interface RequirementItem {
  id: string;
  label?: string;
  value?: string;
  required?: boolean;
  important?: boolean;
  status?: string;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  const { token } = (req.body ?? {}) as { token?: string };
  if (!token || typeof token !== 'string') {
    return res.status(401).json({ error: 'Missing token' });
  }

  try {
    const result = await getSessionByToken(token);
    if (!result) {
      return res.status(403).json({ error: 'Forbidden: invalid session token' });
    }
    if (String(result.role) === 'progress') {
      return res.status(403).json({ error: 'Forbidden: read-only progress token' });
    }

    const session = result.session as unknown as Record<string, unknown>;
    if (session.status === 'submitted') {
      return res.status(409).json({ error: 'Brief has already been submitted.' });
    }
    const requirements = (Array.isArray(session.requirements) ? session.requirements : []) as RequirementItem[];

    const missingImportant = requirements.filter((r) => {
      const isImportant = Boolean(r.required || r.important);
      const isDeferred = r.status === 'deferred' || r.status === 'decideLater';
      const isBlank = !r.value || String(r.value).trim().length === 0;
      return isImportant && !isDeferred && isBlank;
    });

    if (missingImportant.length > 0) {
      return res.status(400).json({
        error: 'Please answer or defer all important questions before submitting.',
        missingIds: missingImportant.map((r) => r.id),
      });
    }

    const updatedSession = {
      ...session,
      status: 'submitted',
      submittedAt: new Date().toISOString(),
    };

    await saveSession(updatedSession as never);
    return res.status(200).json({ session: updatedSession });
  } catch (err) {
    console.error('POST /api/submit error:', err);
    return res.status(500).json({ error: 'Internal Server Error' });
  }
}

