import { describe, expect, it } from 'vitest';
import type { Message, Requirement } from '../shared/types.ts';
import { verifyRequirements } from '../api/_lib/verify.ts';

function makeReq(overrides: Partial<Requirement> = {}): Requirement {
  return {
    id: 'r1',
    category: 'pages',
    value: '5 pages',
    status: 'CONFIRMED',
    sourceMessageId: 'c1',
    exactQuote: '5 pages',
    clarificationQuestion: null,
    deferred: false,
    ...overrides,
  };
}

const BASE_MESSAGES: Message[] = [
  { id: 'c1', from: 'client', text: 'Build a   5-page   website with “contact form” today.' },
  { id: 'c2', from: 'client', text: 'We do NOT want 5 pages, please keep it minimal.' },
  { id: 'c3', from: 'client', text: 'Please include a blog section and newsletter signup.' },
  { id: 'c4', from: 'client', text: 'Also include a newsletter signup on the footer.' },
  { id: 'f1', from: 'freelancer', text: 'I suggest adding a dark mode toggle for free.' },
  { id: 'c5', from: 'client', text: 'We have no budget for animations right now.' },
  { id: 'c6', from: 'client', text: "Don't add live chat support to version one." },
  { id: 'c7', from: 'client', text: 'Build it without payment integration please.' },
  { id: 'c8', from: 'client', text: 'We never asked for user accounts or login.' },
  { id: 'c9', from: 'client', text: 'Use a booking widget instead of contact form.' },
  { id: 'c10', from: 'client', text: 'The word catalog should be spelled cleanly.' },
  { id: 'c11', from: 'client', text: 'Need \uFF21\uFF22\uFF23 branding guidelines.' }, // NFKC fullwidth ABC
];

describe('verifyRequirements — hardened quote verifier', () => {
  const cases: Array<{
    name: string;
    req: Partial<Requirement>;
    expectedStatus: Requirement['status'];
    expectOffsets?: boolean;
    expectSlice?: string;
    expectQuestion?: boolean;
  }> = [
    {
      name: '1. accepts exact client quote with valid offsets',
      req: { sourceMessageId: 'c3', exactQuote: 'blog section', value: 'Blog section', category: 'feature' },
      expectedStatus: 'CONFIRMED',
      expectOffsets: true,
      expectSlice: 'blog section',
    },
    {
      name: '2. normalises multiple spaces and curly quotes while preserving original offsets',
      req: { sourceMessageId: 'c1', exactQuote: 'website with "contact form"', value: 'Contact form', category: 'feature' },
      expectedStatus: 'CONFIRMED',
      expectOffsets: true,
      expectSlice: 'website with “contact form”',
    },
    {
      name: '3. matches case-insensitively and preserves original casing in slice',
      req: { sourceMessageId: 'c3', exactQuote: 'BLOG SECTION', value: 'Blog section', category: 'feature' },
      expectedStatus: 'CONFIRMED',
      expectOffsets: true,
      expectSlice: 'blog section',
    },
    {
      name: '4. normalises Unicode NFKC fullwidth characters',
      req: { sourceMessageId: 'c11', exactQuote: 'abc branding', value: 'ABC branding', category: 'design' },
      expectedStatus: 'CONFIRMED',
      expectOffsets: true,
      expectSlice: '\uFF21\uFF22\uFF23 branding',
    },
    {
      name: '5. rejects one-character quote "5"',
      req: { sourceMessageId: 'c1', exactQuote: '5', value: '5 pages' },
      expectedStatus: 'UNVERIFIED',
      expectOffsets: false,
    },
    {
      name: '6. rejects quote shorter than 4 characters ("seo")',
      req: { sourceMessageId: 'c1', exactQuote: 'seo', value: 'SEO' },
      expectedStatus: 'UNVERIFIED',
      expectOffsets: false,
    },
    {
      name: '7. rejects purely numeric/punctuation quote ("12345!")',
      req: { sourceMessageId: 'c1', exactQuote: '12345!', value: 'Budget' },
      expectedStatus: 'UNVERIFIED',
      expectOffsets: false,
    },
    {
      name: '8. rejects partial-word match (word boundaries: "log" in "blog" or "cata" in "catalog")',
      req: { sourceMessageId: 'c10', exactQuote: 'cata', value: 'Catalog', category: 'content' },
      expectedStatus: 'UNVERIFIED',
      expectOffsets: false,
    },
    {
      name: '9. rejects quote from freelancer message (non-client author)',
      req: { sourceMessageId: 'f1', exactQuote: 'dark mode toggle', value: 'Dark mode', category: 'design' },
      expectedStatus: 'UNVERIFIED',
      expectOffsets: false,
    },
    {
      name: '10. rejects unknown sourceMessageId',
      req: { sourceMessageId: 'missing-id', exactQuote: 'blog section', value: 'Blog section' },
      expectedStatus: 'UNVERIFIED',
      expectOffsets: false,
    },
    {
      name: '11. negation guard: "We do NOT want 5 pages" downgrades CONFIRMED -> UNCLEAR',
      req: { sourceMessageId: 'c2', exactQuote: '5 pages', value: '5 pages' },
      expectedStatus: 'UNCLEAR',
      expectOffsets: true,
      expectSlice: '5 pages',
      expectQuestion: true,
    },
    {
      name: '12. negation guard: "no" before quote downgrades to UNCLEAR',
      req: { sourceMessageId: 'c5', exactQuote: 'animations', value: 'Animations', category: 'design' },
      expectedStatus: 'UNCLEAR',
      expectOffsets: true,
      expectQuestion: true,
    },
    {
      name: '13. negation guard: "don\'t" before quote downgrades to UNCLEAR',
      req: { sourceMessageId: 'c6', exactQuote: 'live chat support', value: 'Live chat', category: 'feature' },
      expectedStatus: 'UNCLEAR',
      expectOffsets: true,
      expectQuestion: true,
    },
    {
      name: '14. negation guard: "without" before quote downgrades to UNCLEAR',
      req: { sourceMessageId: 'c7', exactQuote: 'payment integration', value: 'Payments', category: 'feature' },
      expectedStatus: 'UNCLEAR',
      expectOffsets: true,
      expectQuestion: true,
    },
    {
      name: '15. negation guard: "never" before quote downgrades to UNCLEAR',
      req: { sourceMessageId: 'c8', exactQuote: 'user accounts', value: 'Accounts', category: 'feature' },
      expectedStatus: 'UNCLEAR',
      expectOffsets: true,
      expectQuestion: true,
    },
    {
      name: '16. negation guard: "instead of" before quote downgrades to UNCLEAR',
      req: { sourceMessageId: 'c9', exactQuote: 'contact form', value: 'Contact form', category: 'feature' },
      expectedStatus: 'UNCLEAR',
      expectOffsets: true,
      expectQuestion: true,
    },
    {
      name: '17. duplicate quote across messages succeeds when sourceMessageId is one of them',
      req: { sourceMessageId: 'c4', exactQuote: 'newsletter signup', value: 'Newsletter', category: 'feature' },
      expectedStatus: 'CONFIRMED',
      expectOffsets: true,
      expectSlice: 'newsletter signup',
    },
    {
      name: '18. MISSING requirement clears sourceMessageId, exactQuote, quoteStart, quoteEnd',
      req: { status: 'MISSING', sourceMessageId: 'c1', exactQuote: '5-page', value: 'Page names', category: 'content' },
      expectedStatus: 'MISSING',
      expectOffsets: false,
    },
  ];

  it.each(cases)('$name', ({ req, expectedStatus, expectOffsets, expectSlice, expectQuestion }) => {
    const [result] = verifyRequirements([makeReq(req)], BASE_MESSAGES);
    expect(result.status).toBe(expectedStatus);

    if (expectOffsets) {
      expect(typeof result.quoteStart).toBe('number');
      expect(typeof result.quoteEnd).toBe('number');
      expect(result.quoteEnd!).toBeGreaterThan(result.quoteStart!);
      if (expectSlice) {
        const msg = BASE_MESSAGES.find((m) => m.id === req.sourceMessageId)!;
        expect(msg.text.slice(result.quoteStart!, result.quoteEnd!)).toBe(expectSlice);
      }
    } else {
      expect(result.quoteStart).toBeNull();
      expect(result.quoteEnd).toBeNull();
    }

    if (expectQuestion) {
      expect(result.clarificationQuestion).toBeTruthy();
    }
  });

  it('19. detects contradictions in the same category and marks both UNCLEAR with contradiction entry', () => {
    const messages: Message[] = [
      { id: 'm1', from: 'client', text: 'Build a five page site for our studio.' },
      { id: 'm2', from: 'client', text: 'Actually build an eight page site for launch.' },
    ];
    const reqs: Requirement[] = [
      makeReq({ id: 'r1', category: 'pages', value: '5 pages', sourceMessageId: 'm1', exactQuote: 'five page site' }),
      makeReq({ id: 'r2', category: 'pages', value: '8 pages', sourceMessageId: 'm2', exactQuote: 'eight page site' }),
    ];

    const results = verifyRequirements(reqs, messages);
    expect(results[0].status).toBe('UNCLEAR');
    expect(results[1].status).toBe('UNCLEAR');
    expect(results[0].contradiction).toContain('8 pages');
    expect(results[1].contradiction).toContain('5 pages');
    expect(results[0].clarificationQuestion).toBeTruthy();
    expect(results[1].clarificationQuestion).toBeTruthy();
  });

  it('20. duplicate quote fails if sourceMessageId points to a message NOT containing the quote', () => {
    const [result] = verifyRequirements(
      [makeReq({ sourceMessageId: 'c1', exactQuote: 'newsletter signup', value: 'Newsletter', category: 'feature' })],
      BASE_MESSAGES,
    );
    expect(result.status).toBe('UNVERIFIED');
  });

  it('21. verifies non-English Devanagari and Kannada exact quotes with valid offsets', () => {
    const hiQuote = '5 पेज की वेबसाइट';
    const knQuote = '5 ಪುಟಗಳ ವೆಬ್‌ಸೈಟ್';
    const messages: Message[] = [
      { id: 'hi-1', from: 'client', text: `मुझे ${hiQuote} और संपर्क फॉर्म चाहिए।` },
      { id: 'kn-1', from: 'client', text: `ನನಗೆ ${knQuote} ಮತ್ತು ಸಂಪರ್ಕ ಫಾರ್ಮ್ ಬೇಕು.` },
    ];
    const reqs: Requirement[] = [
      makeReq({ id: 'r-hi', sourceMessageId: 'hi-1', exactQuote: hiQuote, value: '5-page website (Hindi)' }),
      makeReq({ id: 'r-kn', sourceMessageId: 'kn-1', exactQuote: knQuote, value: '5-page website (Kannada)', category: 'feature' }),
    ];

    const [resHi, resKn] = verifyRequirements(reqs, messages);
    expect(resHi.status).toBe('CONFIRMED');
    expect(messages[0].text.slice(resHi.quoteStart!, resHi.quoteEnd!)).toBe(hiQuote);

    expect(resKn.status).toBe('CONFIRMED');
    expect(messages[1].text.slice(resKn.quoteStart!, resKn.quoteEnd!)).toBe(knQuote);
  });
});
