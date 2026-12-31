import { GoogleGenAI } from '@google/genai';
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { z } from 'zod';

const FaqRequestSchema = z.object({
  question: z.string().trim().min(1).max(600),
  requirements: z
    .array(
      z.object({
        category: z.string(),
        value: z.string(),
        status: z.string(),
        exactQuote: z.string().nullable().optional(),
        clarificationQuestion: z.string().nullable().optional(),
        deferred: z.boolean().optional(),
      }),
    )
    .optional(),
  tasks: z
    .array(
      z.object({
        title: z.string(),
        state: z.string(),
      }),
    )
    .optional(),
});

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  const parsed = FaqRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Please enter a valid question.' });
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'your_gemini_api_key_here') {
    return res.status(503).json({ error: 'AI FAQ service not configured' });
  }

  const { question, requirements = [], tasks = [] } = parsed.data;
  const reqSummary =
    requirements.length > 0
      ? requirements
          .map(
            (r) =>
              `- [${r.status}] (${r.category}) ${r.value}${r.deferred ? ' [deferred]' : ''}${r.clarificationQuestion ? ` | Question: ${r.clarificationQuestion}` : ''}`,
          )
          .join('\n')
      : 'No requirements recorded yet.';

  const taskSummary =
    tasks.length > 0
      ? tasks.map((t) => `- [${t.state}] ${t.title}`).join('\n')
      : 'No tasks created yet.';

  const systemPrompt = [
    'You are the BriefReady FAQ Assistant for clients and freelancers.',
    'Answer ONLY using the brief context and BriefReady rules below.',
    'Rules: Be concise (2-4 sentences). Never invent requirements, prices, or deadlines.',
    'If a feature is requested after Brief v1 is frozen, explain it is logged as a Phase 2 scope change.',
    'Explain "Decide later" means skipping a question for now without guessing.',
    '',
    'Current requirements:',
    reqSummary,
    '',
    'Current tasks:',
    taskSummary,
  ].join('\n');

  try {
    const ai = new GoogleGenAI({ apiKey });
    const result = await ai.models.generateContent({
      model: process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite',
      contents: `${systemPrompt}\n\nUser question: ${question}`,
    });

    const answer = result.text?.trim();
    if (!answer) {
      return res.status(502).json({ error: 'Empty AI response' });
    }

    return res.status(200).json({ answer });
  } catch (err) {
    console.error('POST /api/faq error:', err);
    return res.status(500).json({ error: 'Unable to answer right now.' });
  }
}
