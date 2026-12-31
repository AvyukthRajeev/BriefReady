import { z } from 'zod';
import type { Requirement } from '../../shared/types.ts';

export const StatusSchema = z.enum([
  'CONFIRMED',
  'CLIENT_CONFIRMED',
  'UNCLEAR',
  'MISSING',
  'UNVERIFIED',
  'CLARIFIED_PENDING_REVIEW',
]);

export const RequirementCategorySchema = z.enum([
  'pages',
  'feature',
  'content',
  'deadline',
  'design',
  'acceptance',
]);

export const ContradictionEntrySchema = z.object({
  messageId: z.string().min(1),
  exactQuote: z.string().min(1),
  value: z.string().optional(),
});

export const RequirementSchema = z.object({
  id: z.string().min(1, 'Requirement id must be a non-empty string'),
  category: RequirementCategorySchema,
  value: z.string(),
  status: StatusSchema,
  sourceMessageId: z.string().min(1).nullable(),
  exactQuote: z.string().nullable(),
  quoteStart: z.number().int().min(0).nullable().optional(),
  quoteEnd: z.number().int().min(0).nullable().optional(),
  clarificationQuestion: z.string().nullable(),
  deferred: z.boolean(),
  aiFallback: z.boolean().optional(),
  contradiction: z.string().nullable().optional(),
  contradictions: z.array(ContradictionEntrySchema).optional(),
  lastChangedBy: z.string().optional(),
  lastChangedAt: z.string().optional(),
});

export const RequirementsArraySchema = z.array(RequirementSchema);

export const AnalyseRequestSchema = z.object({
  token: z.string().trim().min(1, 'Session token is required'),
  text: z
    .string()
    .trim()
    .min(1, 'Message text is required')
    .max(8000, 'Message text exceeds maximum length of 8000 characters'),
});

export const ScopeDiffItemSchema = z.object({
  type: z.enum(['addition', 'change']),
  requirementId: z.string().min(1).nullable(),
  summary: z.string().min(1),
  exactQuote: z.string().nullable(),
  verified: z.boolean().default(false),
  draftPhase2Reply: z.string().min(1),
});

export const ScopeDiffResultSchema = z.object({
  additions: z.array(ScopeDiffItemSchema),
  changes: z.array(ScopeDiffItemSchema),
});

export type ScopeDiffItem = z.infer<typeof ScopeDiffItemSchema>;
export type ScopeDiffResult = z.infer<typeof ScopeDiffResultSchema>;

function stripMarkdownCodeFences(raw: string): string {
  const trimmed = raw.trim();
  const match = /^```(?:json)?\s*\n?([\s\S]*?)\n?```$/i.exec(trimmed);
  return match ? match[1].trim() : trimmed;
}

function formatZodError(error: z.ZodError): string {
  return error.issues
    .map((issue) => {
      const path = issue.path.length > 0 ? issue.path.join('.') : 'root';
      return `${path}: ${issue.message}`;
    })
    .join('; ');
}

/**
 * Parses a raw JSON string and validates it against the given Zod schema.
 */
export function parseJsonWithSchema<T>(
  rawText: string,
  schema: z.ZodType<T, z.ZodTypeDef, unknown>,
): { ok: true; data: T } | { ok: false; error: string } {
  const cleaned = stripMarkdownCodeFences(rawText);
  if (!cleaned) {
    return { ok: false, error: 'Empty response; expected valid JSON.' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return { ok: false, error: `Invalid JSON: ${message}` };
  }

  const result = schema.safeParse(parsed);
  if (!result.success) {
    return {
      ok: false,
      error: `Schema validation failed: ${formatZodError(result.error)}`,
    };
  }

  return { ok: true, data: result.data };
}

/**
 * Parses a raw JSON string and validates it against the RequirementsArraySchema.
 */
export function parseRequirementsJson(
  rawText: string,
): { ok: true; data: Requirement[] } | { ok: false; error: string } {
  return parseJsonWithSchema(rawText, RequirementsArraySchema);
}

/**
 * Calls `fetchRaw` and validates the returned JSON against `schema` with Zod.
 * Retries once on JSON parse or schema validation failure, then throws a clear error.
 */
export async function validateWithRetry<T>(
  fetchRaw: (attempt: number, previousError?: string) => Promise<string>,
  schema: z.ZodType<T, z.ZodTypeDef, unknown>,
  label: string,
): Promise<T> {
  const firstRaw = await fetchRaw(1);
  const firstResult = parseJsonWithSchema(firstRaw, schema);
  if (firstResult.ok === true) {
    return firstResult.data;
  }

  const secondRaw = await fetchRaw(2, (firstResult as { ok: false; error: string }).error);
  const secondResult = parseJsonWithSchema(secondRaw, schema);
  if (secondResult.ok === true) {
    return secondResult.data;
  }

  throw new Error(
    `${label} failed validation after retry: ${(secondResult as { ok: false; error: string }).error}`,
  );
}

/**
 * Calls `fetchRaw` and validates the returned JSON with Zod.
 * Retries once on JSON parse or schema validation failure, then throws a clear error.
 */
export async function validateRequirementsWithRetry(
  fetchRaw: (attempt: number, previousError?: string) => Promise<string>,
): Promise<Requirement[]> {
  return (await validateWithRetry(
    fetchRaw,
    RequirementsArraySchema,
    'Requirements response',
  )) as Requirement[];
}

/**
 * Calls `fetchRaw` and validates the returned JSON against ScopeDiffResultSchema.
 * Retries once on JSON parse or schema validation failure, then throws a clear error.
 */
export async function validateScopeDiffWithRetry(
  fetchRaw: (attempt: number, previousError?: string) => Promise<string>,
): Promise<ScopeDiffResult> {
  return validateWithRetry(fetchRaw, ScopeDiffResultSchema, 'Scope diff response');
}
