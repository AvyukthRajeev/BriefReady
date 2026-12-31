import type { Message, Requirement } from '../../shared/types.ts';
import type { ScopeDiffItem, ScopeDiffResult } from './schema.js';

/**
 * Verifies each requirement's exactQuote against its source message.
 * - MISSING requirements must have no quote (exactQuote and sourceMessageId set to null).
 * - Any other requirement whose exactQuote is missing or not found verbatim in its
 *   source message is marked UNVERIFIED.
 */
export function verifyRequirements(
  requirements: Requirement[],
  messages: Message[],
): Requirement[] {
  const messageById = new Map<string, Message>();
  for (const msg of messages) {
    messageById.set(msg.id, msg);
  }

  return requirements.map((req) => {
    if (req.status === 'MISSING') {
      return {
        ...req,
        sourceMessageId: null,
        exactQuote: null,
      };
    }

    const sourceMessage =
      req.sourceMessageId !== null ? messageById.get(req.sourceMessageId) : undefined;

    const hasExactQuote =
      typeof req.exactQuote === 'string' &&
      req.exactQuote.length > 0 &&
      sourceMessage !== undefined &&
      sourceMessage.text.includes(req.exactQuote);

    if (!hasExactQuote) {
      return {
        ...req,
        status: 'UNVERIFIED',
      };
    }

    return { ...req };
  });
}

function verifyScopeDiffItem(item: ScopeDiffItem, sourceText: string): ScopeDiffItem {
  const verified =
    typeof item.exactQuote === 'string' &&
    item.exactQuote.length > 0 &&
    sourceText.includes(item.exactQuote);

  return {
    ...item,
    verified,
  };
}

/**
 * Verifies every addition and change exactQuote against the incoming message text.
 */
export function verifyScopeDiff(
  diff: ScopeDiffResult,
  sourceText: string,
): ScopeDiffResult {
  return {
    additions: diff.additions.map((item) => verifyScopeDiffItem(item, sourceText)),
    changes: diff.changes.map((item) => verifyScopeDiffItem(item, sourceText)),
  };
}
