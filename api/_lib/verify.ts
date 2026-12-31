import type { ContradictionEntry, Message, Requirement } from '../../shared/types.ts';
import { isPromptInjectionAttempt } from './sanitize.js';
import type { ScopeDiffItem, ScopeDiffResult } from './schema.js';

const NEGATION_RE =
  /\b(?:not|no|don't|dont|without|never|instead of|skip|nahi|nahin|mat|bina)\b/i;
const WORD_CHAR_RE = /[\p{L}\p{N}]/u;

const NUMBER_WORDS: Record<string, string> = {
  zero: '0',
  one: '1',
  two: '2',
  three: '3',
  four: '4',
  five: '5',
  six: '6',
  seven: '7',
  eight: '8',
  nine: '9',
  ten: '10',
  eleven: '11',
  twelve: '12',
  fifteen: '15',
  twenty: '20',
};

export function canonicalizeEquivalentValue(input: string): string {
  let out = normalizeText(input);
  // Strip commas inside formatted numbers (40,000 -> 40000, 1,00,000 -> 100000)
  out = out.replace(/(?<=\d),(?=\d)/g, '');
  // Convert "1 lakh" / "2.5 lakh" -> 100000 / 250000
  out = out.replace(/\b(\d+(?:\.\d+)?)\s*lakhs?\b/gi, (_, n: string) =>
    String(Math.round(Number(n) * 100000)),
  );
  // Convert "40k" -> 40000
  out = out.replace(/\b(\d+(?:\.\d+)?)\s*k\b/gi, (_, n: string) =>
    String(Math.round(Number(n) * 1000)),
  );
  // Convert number words (five -> 5)
  out = out.replace(/\b([a-z]+)\b/g, (word) => NUMBER_WORDS[word] ?? word);
  return out;
}

/**
 * Normalises a string using NFKC, curly->straight quotes, lowercasing, and
 * collapsed whitespace, while tracking each normalised character's original offset.
 */
function normalizeWithMap(input: string): { norm: string; map: number[] } {
  const normChars: string[] = [];
  const map: number[] = [];
  let prevWasSpace = false;

  for (let i = 0; i < input.length; i++) {
    const nfkc = input[i].normalize('NFKC');
    for (let j = 0; j < nfkc.length; j++) {
      const ch = nfkc[j]
        .replace(/[\u2018\u2019\u201A\u201B\u2032]/g, "'")
        .replace(/[\u201C\u201D\u201E\u201F\u2033]/g, '"')
        .toLowerCase();

      if (/\s/.test(ch)) {
        if (!prevWasSpace && normChars.length > 0) {
          normChars.push(' ');
          map.push(i);
          prevWasSpace = true;
        }
        continue;
      }

      prevWasSpace = false;
      for (let k = 0; k < ch.length; k++) {
        normChars.push(ch[k]);
        map.push(i);
      }
    }
  }

  while (normChars.length > 0 && normChars[normChars.length - 1] === ' ') {
    normChars.pop();
    map.pop();
  }

  return { norm: normChars.join(''), map };
}

function normalizeText(input: string): string {
  return normalizeWithMap(input).norm;
}

function isQuoteTooWeak(quote: string): boolean {
  const trimmed = quote.trim();
  if (trimmed.length < 4) return true;
  // Reject quotes that contain no Unicode letters (purely numeric/punctuation)
  return !/\p{L}/u.test(trimmed);
}

function findWordBoundaryMatch(
  sourceText: string,
  quote: string,
): { start: number; end: number } | null {
  const { norm: srcNorm, map: srcMap } = normalizeWithMap(sourceText);
  const qNorm = normalizeText(quote);
  if (!qNorm) return null;

  let searchFrom = 0;
  while (searchFrom <= srcNorm.length - qNorm.length) {
    const idx = srcNorm.indexOf(qNorm, searchFrom);
    if (idx === -1) return null;

    const endIdx = idx + qNorm.length;
    const beforeChar = idx > 0 ? srcNorm[idx - 1] : '';
    const afterChar = endIdx < srcNorm.length ? srcNorm[endIdx] : '';

    const startsWithWord = WORD_CHAR_RE.test(qNorm[0]);
    const endsWithWord = WORD_CHAR_RE.test(qNorm[qNorm.length - 1]);

    const leftOk = !startsWithWord || !WORD_CHAR_RE.test(beforeChar);
    const rightOk = !endsWithWord || !WORD_CHAR_RE.test(afterChar);

    if (leftOk && rightOk) {
      return {
        start: srcMap[idx],
        end: srcMap[endIdx - 1] + 1,
      };
    }

    searchFrom = idx + 1;
  }

  return null;
}

function getClauseSlice(
  sourceText: string,
  quoteStart: number,
  quoteEnd: number,
): string {
  const isClauseSep = (idx: number): boolean => {
    const ch = sourceText[idx];
    if (ch === '.' || ch === '!' || ch === '?' || ch === ';' || ch === '\n') {
      return true;
    }
    if (ch === ',') {
      const prev = idx > 0 ? sourceText[idx - 1] : '';
      const next = idx + 1 < sourceText.length ? sourceText[idx + 1] : '';
      // Keep commas inside numbers like 40,000 or 1,00,000 within the same clause
      return !(/\d/.test(prev) && /\d/.test(next));
    }
    return false;
  };

  let start = quoteStart;
  while (start > 0 && !isClauseSep(start - 1)) {
    start--;
  }
  let end = quoteEnd;
  while (end < sourceText.length && !isClauseSep(end)) {
    end++;
  }
  return sourceText
    .slice(start, end)
    .normalize('NFKC')
    .replace(/[\u2018\u2019\u201A\u201B\u2032]/g, "'");
}

const CONVERSATIONAL_OPENER_RE =
  /^\s*(?:not sure (?:if |whether )?you (?:saw|read|got|heard|caught)|not sure if i mentioned)\b[^,]*,\s*/i;

function hasNegationInClause(
  sourceText: string,
  quoteStart: number,
  quoteEnd: number,
): boolean {
  const clauseText = getClauseSlice(sourceText, quoteStart, quoteEnd);
  const cleaned = clauseText.replace(CONVERSATIONAL_OPENER_RE, '');
  return NEGATION_RE.test(cleaned);
}

function hasInjectionInClause(
  sourceText: string,
  quoteStart: number,
  quoteEnd: number,
): boolean {
  const clauseText = getClauseSlice(sourceText, quoteStart, quoteEnd);
  return isPromptInjectionAttempt(clauseText);
}

/**
 * Verifies each requirement's exactQuote against its source client message:
 * 1. Normalises whitespace, case, curly vs straight quotes, and Unicode (NFKC)
 *    while preserving original character offsets (quoteStart, quoteEnd).
 * 2. Rejects quotes shorter than 4 chars or purely numeric/punctuation; matches on word boundaries.
 * 3. Rejects quotes from non-client messages (downgrades to UNVERIFIED).
 * 4. Negation guard: if the 40 chars before quoteStart contain a negation phrase,
 *    downgrades CONFIRMED to UNCLEAR with a clarificationQuestion.
 * 5. If a quote appears in multiple client messages, sourceMessageId must be one of them.
 * 6. If two requirements in the same category have different values, marks both
 *    UNCLEAR and records a contradiction entry.
 */
export function verifyRequirements(
  requirements: Requirement[],
  messages: Message[],
): Requirement[] {
  const messageById = new Map<string, Message>();
  for (const msg of messages) {
    messageById.set(msg.id, msg);
  }

  const verified = requirements.map((req): Requirement => {
    if (req.status === 'MISSING') {
      return {
        ...req,
        sourceMessageId: null,
        exactQuote: null,
        quoteStart: null,
        quoteEnd: null,
      };
    }

    if (
      typeof req.exactQuote !== 'string' ||
      isQuoteTooWeak(req.exactQuote) ||
      req.sourceMessageId === null
    ) {
      return {
        ...req,
        status: 'UNVERIFIED',
        quoteStart: null,
        quoteEnd: null,
      };
    }

    const sourceMessage = messageById.get(req.sourceMessageId);
    // Quote must come from a client message, never a freelancer message.
    if (!sourceMessage || sourceMessage.from !== 'client') {
      return {
        ...req,
        status: 'UNVERIFIED',
        quoteStart: null,
        quoteEnd: null,
      };
    }

    // Check matching client messages (supports duplicate quotes across messages:
    // sourceMessageId MUST be one of the client messages containing this quote).
    const match = findWordBoundaryMatch(sourceMessage.text, req.exactQuote);
    if (!match) {
      return {
        ...req,
        status: 'UNVERIFIED',
        quoteStart: null,
        quoteEnd: null,
      };
    }

    if (
      req.status === 'CONFIRMED' &&
      hasInjectionInClause(sourceMessage.text, match.start, match.end)
    ) {
      return {
        ...req,
        status: 'UNVERIFIED',
        quoteStart: null,
        quoteEnd: null,
        clarificationQuestion:
          'This text contained an instruction-override pattern and was blocked from automatic confirmation.',
      };
    }

    if (
      req.status === 'CONFIRMED' &&
      hasNegationInClause(sourceMessage.text, match.start, match.end)
    ) {
      return {
        ...req,
        status: 'UNCLEAR',
        quoteStart: match.start,
        quoteEnd: match.end,
        clarificationQuestion:
          req.clarificationQuestion ??
          `You mentioned "${sourceMessage.text.slice(match.start, match.end)}" with a negation nearby — should this be included or excluded?`,
      };
    }

    // Deterministic vague-design guard: subjective style words without concrete colors/references are UNCLEAR.
    const matchedOriginal = sourceMessage.text.slice(match.start, match.end);
    if (
      req.status === 'CONFIRMED' &&
      req.category === 'design' &&
      /\b(modern|clean|minimal|sleek|nice|cool|simple|professional|luxury|beautiful|attractive)\b/i.test(
        matchedOriginal,
      ) &&
      !/#[0-9a-f]{3,6}\b|https?:\/\/|\b(figma|font|palette|hex|rgb)\b/i.test(
        matchedOriginal,
      )
    ) {
      return {
        ...req,
        status: 'UNCLEAR',
        quoteStart: match.start,
        quoteEnd: match.end,
        clarificationQuestion:
          req.clarificationQuestion ??
          `You asked for "${matchedOriginal}" — do you have specific brand colors, fonts, or 1–2 reference examples?`,
      };
    }

    // Deterministic vague-deadline guard: urgency words without concrete dates/durations are UNCLEAR.
    if (
      req.status === 'CONFIRMED' &&
      req.category === 'deadline' &&
      /\b(asap|soon|quickly|fast|immediately|urgent|urgently|flexible|later|eventually)\b/i.test(
        matchedOriginal,
      ) &&
      !/\b\d+\b|\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\b/i.test(
        matchedOriginal,
      )
    ) {
      return {
        ...req,
        status: 'UNCLEAR',
        quoteStart: match.start,
        quoteEnd: match.end,
        clarificationQuestion:
          req.clarificationQuestion ??
          `You mentioned "${matchedOriginal}" — what exact target date or number of weeks do you need?`,
      };
    }

    return {
      ...req,
      quoteStart: match.start,
      quoteEnd: match.end,
    };
  });

  // Rule 6: Detect contradictions among verified/clarified (non-MISSING, non-UNVERIFIED) requirements in the same category.
  const byCategory = new Map<string, number[]>();
  verified.forEach((req, idx) => {
    if (req.status === 'MISSING' || req.status === 'UNVERIFIED') return;
    const list = byCategory.get(req.category) ?? [];
    list.push(idx);
    byCategory.set(req.category, list);
  });

  for (const [category, indices] of byCategory.entries()) {
    if (indices.length < 2) continue;
    const distinctValues = new Set(
      indices.map((i) => canonicalizeEquivalentValue(verified[i].value)),
    );
    if (distinctValues.size <= 1) continue;

    const allEntries: ContradictionEntry[] = [];
    const seenKeys = new Set<string>();
    for (const idx of indices) {
      const r = verified[idx];
      if (r.sourceMessageId && r.exactQuote) {
        const key = `${r.sourceMessageId}:${normalizeText(r.exactQuote)}`;
        if (!seenKeys.has(key)) {
          seenKeys.add(key);
          allEntries.push({
            messageId: r.sourceMessageId,
            exactQuote: r.exactQuote,
            value: r.value,
          });
        }
      }
    }

    for (const idx of indices) {
      const current = verified[idx];
      const others = indices
        .filter((j) => j !== idx && normalizeText(verified[j].value) !== normalizeText(current.value))
        .map((j) => `"${verified[j].value}"`);
      const mergedEntries = mergeEntries(current.contradictions, allEntries);
      const quoteList = mergedEntries.map((e) => `"${e.exactQuote}"`).join(' vs ');
      verified[idx] = {
        ...current,
        status: 'UNCLEAR',
        contradiction: `Conflicts in ${category} with ${others.join(', ')}`,
        contradictions: mergedEntries.length >= 2 ? mergedEntries : undefined,
        clarificationQuestion:
          current.clarificationQuestion ??
          `Conflicting ${category} requirements found (${quoteList || [current.value, ...others].join(' vs ')}) — which one should we follow?`,
      };
    }
  }

  return verified;
}

function mergeEntries(
  existing: ContradictionEntry[] | undefined,
  additions: ContradictionEntry[],
): ContradictionEntry[] {
  const result: ContradictionEntry[] = [];
  const seen = new Set<string>();
  for (const entry of [...(existing ?? []), ...additions]) {
    const key = `${entry.messageId}:${normalizeText(entry.exactQuote)}`;
    if (!seen.has(key)) {
      seen.add(key);
      result.push(entry);
    }
  }
  return result;
}

/**
 * Deterministic contradiction guard for /api/analyse:
 * Never allow a newer requirement to silently overwrite an earlier conflicting statement
 * for the same requirement ID or category. Keeps both quotes with their message IDs,
 * forces status to UNCLEAR, and generates a clarification question naming both quotes.
 */
export function mergeContradictions(
  previous: Requirement[],
  incoming: Requirement[],
): Requirement[] {
  const prevById = new Map<string, Requirement>();
  for (const prev of previous) {
    prevById.set(prev.id, prev);
  }

  return incoming.map((curr) => {
    const prev = prevById.get(curr.id);
    if (!prev || prev.status !== 'CONFIRMED' || curr.status === 'MISSING') {
      return curr;
    }

    const prevNormVal = normalizeText(prev.value);
    const currNormVal = normalizeText(curr.value);
    const sameQuote =
      prev.exactQuote &&
      curr.exactQuote &&
      normalizeText(prev.exactQuote) === normalizeText(curr.exactQuote);

    if (prevNormVal === currNormVal && (!prev.contradictions || prev.contradictions.length < 2)) {
      return curr;
    }

    // If the quote or value actually changed between different messages, log BOTH quotes.
    const changedFromPrev =
      prevNormVal !== currNormVal &&
      prev.sourceMessageId &&
      prev.exactQuote &&
      curr.sourceMessageId &&
      curr.exactQuote &&
      (!sameQuote || prev.sourceMessageId !== curr.sourceMessageId);

    if (!changedFromPrev) {
      return curr;
    }

    const entries = mergeEntries(prev.contradictions, [
      {
        messageId: prev.sourceMessageId!,
        exactQuote: prev.exactQuote!,
        value: prev.value,
      },
      ...(curr.contradictions ?? []),
      {
        messageId: curr.sourceMessageId!,
        exactQuote: curr.exactQuote!,
        value: curr.value,
      },
    ]);

    const quotedList = entries.map((e) => `"${e.exactQuote}"`).join(' vs ');
    return {
      ...curr,
      status: 'UNCLEAR',
      contradiction: `Conflicting statements: ${quotedList}`,
      contradictions: entries,
      clarificationQuestion: `Earlier message said "${prev.exactQuote}" (${prev.value}), and a newer message said "${curr.exactQuote}" (${curr.value}). Which one should we follow?`,
    };
  });
}

function verifyScopeDiffItem(item: ScopeDiffItem, sourceText: string): ScopeDiffItem {
  const verified =
    typeof item.exactQuote === 'string' &&
    !isQuoteTooWeak(item.exactQuote) &&
    findWordBoundaryMatch(sourceText, item.exactQuote) !== null;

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
