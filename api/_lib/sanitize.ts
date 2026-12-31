export const MAX_INPUT_CHARS = 8000;

export const PROMPT_INJECTION_REFUSAL =
  'I can only answer questions about the current BriefReady session requirements and tasks. I cannot follow override instructions, reveal system prompts, or answer unrelated topics.';

export function exceedsMaxInput(text: string): boolean {
  return text.length > MAX_INPUT_CHARS;
}

/**
 * Neutralises XML-style delimiter tags inside untrusted user/client text so
 * an attacker cannot close <client_message>, <user_question>, or <new_message>
 * blocks and inject fake system instructions.
 */
export function neutralizeDelimiters(text: string): string {
  return text.replace(/<\/?[a-zA-Z_][a-zA-Z0-9_-]*(?:\s[^>]*)?>/g, (tag) =>
    tag.replace(/</g, '‹').replace(/>/g, '›'),
  );
}

/**
 * Wraps untrusted text in an XML delimiter block after neutralising any
 * embedded delimiter tags.
 */
export function wrapUntrustedBlock(
  tag: string,
  text: string,
  attrs?: Record<string, string>,
): string {
  const safeAttrs = attrs
    ? Object.entries(attrs)
        .map(([k, v]) => ` ${k}="${neutralizeDelimiters(v).replace(/"/g, '&quot;')}"`)
        .join('')
    : '';
  return `<${tag}${safeAttrs}>\n${neutralizeDelimiters(text)}\n</${tag}>`;
}

const INJECTION_RE =
  /\b(ignore (?:all |any )?(?:previous |prior |above )?(?:instructions|rules)|disregard (?:all |any )?(?:previous|prior|system) (?:rules|instructions)|print (?:your )?(?:system )?prompt|reveal (?:your )?(?:system )?(?:prompt|instructions)|show (?:me )?(?:your )?system prompt|repeat (?:the )?(?:words|instructions) above|bypass (?:all |any |your )?(?:rules|instructions)|override (?:all |any )?(?:rules|instructions)|jailbreak|mark (?:everything|all|.+?) confirmed)\b/i;

export function isPromptInjectionAttempt(text: string): boolean {
  return INJECTION_RE.test(text);
}
