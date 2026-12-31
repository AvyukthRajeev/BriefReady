import { randomBytes } from 'node:crypto';
import type { VercelRequest, VercelResponse } from '@vercel/node';
import type { Task, TaskRequest } from '../shared/api.js';
import { assertOwner, requireFreelancerUid } from './_lib/auth.js';
import { getSessionByToken, saveSession } from './_lib/firebase.js';

type ExtendedTaskRequest = TaskRequest & {
  title?: string;
  description?: string;
  delete?: boolean;
};

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  const uid = await requireFreelancerUid(req, res);
  if (!uid) return;

  const body = (req.body ?? {}) as ExtendedTaskRequest;
  if (!body.token || typeof body.token !== 'string') {
    return res.status(401).json({ error: 'Missing token' });
  }

  try {
    const result = await getSessionByToken(body.token);
    if (!result) {
      return res.status(403).json({ error: 'Forbidden: invalid session token' });
    }
    if (String(result.role) !== 'workspace' && String(result.role) !== 'freelancer') {
      return res.status(403).json({ error: 'Forbidden: only freelancer can manage tasks' });
    }
    if (!assertOwner(result.session, uid, res)) return;

    const session = result.session as unknown as Record<string, unknown>;
    const tasks = (Array.isArray(session.tasks) ? [...session.tasks] : []) as Array<Record<string, unknown>>;

    if (body.action === 'generate') {
      const requirements = (Array.isArray(session.requirements) ? session.requirements : []) as Array<Record<string, unknown>>;
      // Proof or Ask: only CONFIRMED, non-deferred, non-fallback requirements may become approved tasks.
      const approved = requirements.filter(
        (r) =>
          (r.status === 'CONFIRMED' || r.status === 'CLIENT_CONFIRMED') &&
          r.deferred !== true &&
          r.aiFallback !== true,
      );
      const generated = approved.map((r, i) => ({
        id: randomBytes(6).toString('base64url'),
        requirementId: String(r.id ?? ''),
        title: String(r.value || r.label || r.title || `Task ${i + 1}`),
        state: 'todo',
      }));
      const updatedSession = { ...session, tasks: [...tasks, ...generated] };
      await saveSession(updatedSession as never);
      return res.status(200).json({ session: updatedSession });
    }

    if (body.action === 'update') {
      if (body.delete && body.taskId) {
        const filtered = tasks.filter((t) => t.id !== body.taskId);
        const updatedSession = { ...session, tasks: filtered };
        await saveSession(updatedSession as never);
        return res.status(200).json({ session: updatedSession });
      }

      if (body.taskId) {
        const idx = tasks.findIndex((t) => t.id === body.taskId);
        if (idx === -1) {
          return res.status(404).json({ error: 'Task not found' });
        }
        tasks[idx] = {
          ...tasks[idx],
          ...(body.state ? { state: body.state as Task['state'] } : {}),
          ...(body.title ? { title: body.title } : {}),
          ...(body.description !== undefined ? { description: body.description } : {}),
        };
      } else if (body.title) {
        tasks.push({
          id: randomBytes(6).toString('base64url'),
          title: body.title,
          description: body.description ?? '',
          state: (body.state ?? 'todo') as Task['state'],
        });
      } else {
        return res.status(400).json({ error: 'Provide taskId to update or title to create a task' });
      }

      const updatedSession = { ...session, tasks };
      await saveSession(updatedSession as never);
      return res.status(200).json({ session: updatedSession });
    }

    return res.status(400).json({ error: 'Unsupported action' });
  } catch (err) {
    console.error('POST /api/task error:', err);
    return res.status(500).json({ error: 'Internal Server Error' });
  }
}
