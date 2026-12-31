import type { GoogleGenAI } from '@google/genai';

export const GEMINI_MODEL =
  process.env.GEMINI_MODEL?.trim() || 'gemini-3.5-flash-lite';

export const FALLBACK_MODEL =
  process.env.GEMINI_FALLBACK_MODEL?.trim() || 'gemini-2.5-flash';

function isRetryableGeminiError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return (
    /\b(404|429|500|502|503|504)\b/.test(msg) ||
    msg.includes('UNAVAILABLE') ||
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('NOT_FOUND') ||
    msg.includes('high demand') ||
    msg.includes('quota')
  );
}

export interface ResilientGenerateParams {
  contents: string;
  systemInstruction?: string;
  responseMimeType?: string;
  temperature?: number;
  maxOutputTokens?: number;
}

/**
 * Calls Gemini on GEMINI_MODEL; on 404, 429, or 5xx it retries once, then tries
 * FALLBACK_MODEL, and if that still fails throws a clearly labelled error.
 * Never returns fake or fabricated results.
 */
export async function generateWithResilience(
  ai: GoogleGenAI,
  params: ResilientGenerateParams,
): Promise<{ text: string; modelUsed: string }> {
  const runOnce = async (model: string): Promise<string> => {
    const response = await ai.models.generateContent({
      model,
      contents: params.contents,
      config: {
        ...(params.systemInstruction
          ? { systemInstruction: params.systemInstruction }
          : {}),
        ...(params.responseMimeType
          ? { responseMimeType: params.responseMimeType }
          : {}),
        ...(params.temperature !== undefined
          ? { temperature: params.temperature }
          : {}),
        ...(params.maxOutputTokens !== undefined
          ? { maxOutputTokens: params.maxOutputTokens }
          : {}),
      },
    });
    return response.text ?? '';
  };

  let lastError: unknown;

  // Attempt 1 + 1 retry on primary GEMINI_MODEL
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const text = await runOnce(GEMINI_MODEL);
      return { text, modelUsed: GEMINI_MODEL };
    } catch (err) {
      lastError = err;
      if (attempt === 1 && isRetryableGeminiError(err)) {
        await new Promise((r) => setTimeout(r, 300));
        continue;
      }
      if (!isRetryableGeminiError(err)) {
        throw err;
      }
    }
  }

  // Fallback attempt on FALLBACK_MODEL
  if (FALLBACK_MODEL !== GEMINI_MODEL) {
    try {
      const text = await runOnce(FALLBACK_MODEL);
      return { text, modelUsed: FALLBACK_MODEL };
    } catch (fallbackErr) {
      lastError = fallbackErr;
    }
  }

  const detail =
    lastError instanceof Error ? lastError.message : String(lastError);
  throw new Error(
    `AI_MODEL_UNAVAILABLE (${GEMINI_MODEL} + fallback ${FALLBACK_MODEL} failed): ${detail}`,
  );
}
