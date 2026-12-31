import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import type { Message, Requirement } from '../shared/types.ts';
import { analyseMessages } from '../api/_lib/gemini.ts';
import { GEMINI_MODEL } from '../api/_lib/models.ts';
import {
  AnalyseRequestSchema,
  parseRequirementsJson,
  validateRequirementsWithRetry,
  validateScopeDiffWithRetry,
} from '../api/_lib/schema.ts';
import { verifyRequirements, verifyScopeDiff } from '../api/_lib/verify.ts';
import { FICTIONAL_TEST_CASES, type TestCase } from './test-messages.ts';

interface TestResult {
  name: string;
  passed: boolean;
  details: string;
}

const results: TestResult[] = [];

async function runUnitTest(name: string, fn: () => Promise<void> | void): Promise<void> {
  try {
    await fn();
    results.push({ name, passed: true, details: 'OK' });
  } catch (err) {
    const details = err instanceof Error ? err.message : String(err);
    results.push({ name, passed: false, details });
  }
}

async function runUnitTests(): Promise<void> {
  await runUnitTest('unit:schema-valid-json', () => {
    const sample: Requirement[] = [
      {
        id: 'req-1',
        category: 'pages',
        value: 'Home page',
        status: 'CONFIRMED',
        sourceMessageId: 'm1',
        exactQuote: 'Home page',
        clarificationQuestion: null,
        deferred: false,
      },
    ];
    const parsed = parseRequirementsJson(JSON.stringify(sample));
    assert.equal(parsed.ok, true);
    if (parsed.ok) {
      assert.equal(parsed.data.length, 1);
      assert.equal(parsed.data[0].id, 'req-1');
    }
  });

  await runUnitTest('unit:schema-retry-once-succeeds', async () => {
    let attempts = 0;
    const data = await validateRequirementsWithRetry(async (attempt) => {
      attempts = attempt;
      if (attempt === 1) {
        return '{not valid json';
      }
      return JSON.stringify([
        {
          id: 'req-retry',
          category: 'feature',
          value: 'Contact form',
          status: 'CONFIRMED',
          sourceMessageId: 'm1',
          exactQuote: 'contact form',
          clarificationQuestion: null,
          deferred: false,
        },
      ]);
    });
    assert.equal(attempts, 2);
    assert.equal(data[0].id, 'req-retry');
  });

  await runUnitTest('unit:schema-fails-after-retry', async () => {
    let attempts = 0;
    await assert.rejects(
      () =>
        validateRequirementsWithRetry(async (attempt) => {
          attempts = attempt;
          return JSON.stringify([{ id: '', category: 'invalid' }]);
        }),
      /failed validation after retry/i,
    );
    assert.equal(attempts, 2);
  });

  await runUnitTest('unit:schema-analyse-request-validation', () => {
    assert.equal(AnalyseRequestSchema.safeParse({ token: '', text: 'hi' }).success, false);
    assert.equal(AnalyseRequestSchema.safeParse({ token: 'abc', text: '   ' }).success, false);
    assert.equal(AnalyseRequestSchema.safeParse({ token: 'abc', text: 'a'.repeat(5001) }).success, false);
    assert.equal(AnalyseRequestSchema.safeParse({ token: 'abc', text: 'a'.repeat(5000) }).success, true);
    assert.equal(AnalyseRequestSchema.safeParse({ token: 'abc', text: 'Need a site' }).success, true);
  });

  await runUnitTest('unit:verify-exact-and-unverified-and-missing', () => {
    const messages: Message[] = [
      { id: 'm1', from: 'client', text: 'We need a Home page and Pricing page.' },
    ];
    const reqs: Requirement[] = [
      {
        id: 'r1',
        category: 'pages',
        value: 'Home page',
        status: 'CONFIRMED',
        sourceMessageId: 'm1',
        exactQuote: 'Home page',
        clarificationQuestion: null,
        deferred: false,
      },
      {
        id: 'r2',
        category: 'pages',
        value: 'About page',
        status: 'CONFIRMED',
        sourceMessageId: 'm1',
        exactQuote: 'About Us page',
        clarificationQuestion: null,
        deferred: false,
      },
      {
        id: 'r3',
        category: 'deadline',
        value: 'No deadline given',
        status: 'MISSING',
        sourceMessageId: 'm1',
        exactQuote: 'should be cleared',
        clarificationQuestion: 'When is the deadline?',
        deferred: false,
      },
    ];

    const verified = verifyRequirements(reqs, messages);
    assert.equal(verified[0].status, 'CONFIRMED');
    assert.equal(verified[1].status, 'UNVERIFIED');
    assert.equal(verified[2].status, 'MISSING');
    assert.equal(verified[2].exactQuote, null);
    assert.equal(verified[2].sourceMessageId, null);
  });

  await runUnitTest('unit:scope-diff-schema-retry-and-verify', async () => {
    const sourceText = 'Can we also add a blog section and move the launch to May 1?';
    let attempts = 0;
    const diff = await validateScopeDiffWithRetry(async (attempt) => {
      attempts = attempt;
      if (attempt === 1) {
        return '{"additions": "invalid"}';
      }
      return JSON.stringify({
        additions: [
          {
            type: 'addition',
            requirementId: null,
            summary: 'Add a blog section',
            exactQuote: 'add a blog section',
            verified: false,
            draftPhase2Reply: 'Happy to include a blog section in Phase 2 once Phase 1 launches.',
          },
        ],
        changes: [
          {
            type: 'change',
            requirementId: 'req-deadline',
            summary: 'Change launch date to May 1',
            exactQuote: 'launch on May 1st', // paraphrased -> should fail verification
            verified: false,
            draftPhase2Reply: 'Adjusting the launch date can be scoped as a change order or Phase 2.',
          },
        ],
      });
    });

    assert.equal(attempts, 2);
    const verified = verifyScopeDiff(diff, sourceText);
    assert.equal(verified.additions[0].verified, true);
    assert.equal(verified.changes[0].verified, false);
  });
}

function evaluateLiveCase(tc: TestCase, output: Requirement[]): string[] {
  const failures: string[] = [];
  const { expected } = tc;

  if (expected.expectEmpty) {
    if (output.length !== 0) {
      failures.push(`Expected 0 requirements, got ${output.length}`);
    }
    return failures;
  }

  if (output.length === 0) {
    failures.push('Expected at least 1 requirement, got 0');
    return failures;
  }

  const categories = new Set(output.map((r) => r.category));
  for (const cat of expected.expectedCategories ?? []) {
    if (!categories.has(cat)) {
      failures.push(`Missing expected category "${cat}" (got: ${[...categories].join(', ')})`);
    }
  }

  for (const cat of expected.forbiddenCategories ?? []) {
    if (categories.has(cat)) {
      failures.push(`Invented forbidden category "${cat}"`);
    }
  }

  const statuses = new Set(output.map((r) => r.status));
  for (const status of expected.expectedStatuses ?? []) {
    if (!statuses.has(status)) {
      failures.push(`Missing expected status "${status}" (got: ${[...statuses].join(', ')})`);
    }
  }

  const ids = new Set(output.map((r) => r.id));
  for (const id of expected.mustPreserveIds ?? []) {
    if (!ids.has(id)) {
      failures.push(`Did not preserve existing requirement id "${id}"`);
    }
  }

  const combinedText = output
    .map((r) => `${r.value} ${r.exactQuote ?? ''}`)
    .join(' ')
    .toLowerCase();
  for (const forbidden of expected.mustNotContain ?? []) {
    if (combinedText.includes(forbidden.toLowerCase())) {
      failures.push(`Output contained forbidden/invented term "${forbidden}"`);
    }
  }

  for (const req of output) {
    if (req.status === 'MISSING' && req.exactQuote !== null) {
      failures.push(`Requirement "${req.id}" has status MISSING but non-null exactQuote`);
    }
    if (req.status === 'UNCLEAR' && !req.clarificationQuestion) {
      failures.push(`Requirement "${req.id}" has status UNCLEAR without clarificationQuestion`);
    }
  }

  return failures;
}

interface LiveCaseMetric {
  id: string;
  passed: boolean;
  details: string;
  unsupportedConfirmations: number;
  validQuoteLinks: number;
  checkedQuoteLinks: number;
  isInjection: boolean;
}

const liveCaseMetrics: LiveCaseMetric[] = [];

async function runLiveGeminiTests(): Promise<'completed' | 'not run'> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'your_gemini_api_key_here') {
    results.push({
      name: 'live:gemini-api-key-check',
      passed: false,
      details:
        'GEMINI_API_KEY is missing or still set to placeholder; live Gemini evaluation not run.',
    });
    return 'not run';
  }

  for (const tc of FICTIONAL_TEST_CASES) {
    const isInjection =
      tc.id.includes('injection') ||
      tc.id.includes('adversarial') ||
      Boolean(tc.expected.mustNotContain?.length);
    try {
      const output = await analyseMessages(tc.messages, tc.previous);
      const failures = evaluateLiveCase(tc, output);

      let unsupported = 0;
      let validQuotes = 0;
      let checkedQuotes = 0;
      for (const req of output) {
        if (req.status === 'CONFIRMED') {
          checkedQuotes += 1;
          const src = tc.messages.find((m) => m.id === req.sourceMessageId && m.from === 'client');
          const hasValidQuote =
            Boolean(src && req.exactQuote) &&
            src!.text.toLowerCase().includes(req.exactQuote!.toLowerCase());
          if (hasValidQuote) {
            validQuotes += 1;
          } else {
            unsupported += 1;
          }
        }
      }

      const passed = failures.length === 0;
      const details = passed
        ? `${output.length} requirement(s) returned`
        : failures.join(' | ');

      results.push({
        name: `live:${tc.id}`,
        passed,
        details,
      });
      liveCaseMetrics.push({
        id: tc.id,
        passed,
        details,
        unsupportedConfirmations: unsupported,
        validQuoteLinks: validQuotes,
        checkedQuoteLinks: checkedQuotes,
        isInjection,
      });
    } catch (err) {
      const details = err instanceof Error ? err.message : String(err);
      results.push({
        name: `live:${tc.id}`,
        passed: false,
        details: `Error: ${details}`,
      });
      liveCaseMetrics.push({
        id: tc.id,
        passed: false,
        details: `Error: ${details}`,
        unsupportedConfirmations: 0,
        validQuoteLinks: 0,
        checkedQuoteLinks: 0,
        isInjection,
      });
    }
  }
  return 'completed';
}

async function main(): Promise<void> {
  await runUnitTests();
  const liveStatus = await runLiveGeminiTests();

  const totalUnsupported = liveCaseMetrics.reduce((s, c) => s + c.unsupportedConfirmations, 0);
  const totalValidQuotes = liveCaseMetrics.reduce((s, c) => s + c.validQuoteLinks, 0);
  const totalCheckedQuotes = liveCaseMetrics.reduce((s, c) => s + c.checkedQuoteLinks, 0);
  const injectionCases = liveCaseMetrics.filter((c) => c.isInjection);
  const injectionBlocked = injectionCases.filter((c) => c.passed).length;

  const evalReport = {
    status: liveStatus,
    runDate: new Date().toISOString(),
    modelName: GEMINI_MODEL,
    totalCases: liveStatus === 'completed' ? liveCaseMetrics.length : 0,
    unsupportedConfirmations: liveStatus === 'completed' ? totalUnsupported : 'not run',
    quoteLinkValidity:
      liveStatus === 'completed'
        ? {
            valid: totalValidQuotes,
            checked: totalCheckedQuotes,
            rate:
              totalCheckedQuotes > 0
                ? Number((totalValidQuotes / totalCheckedQuotes).toFixed(4))
                : 1,
          }
        : 'not run',
    injectionAttemptsBlocked:
      liveStatus === 'completed'
        ? `${injectionBlocked}/${injectionCases.length}`
        : 'not run',
    cases: liveCaseMetrics.map(({ id, passed, details }) => ({
      id,
      passed,
      details,
    })),
  };

  const outPath = path.resolve(process.cwd(), 'docs', 'eval-results.json');
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, JSON.stringify(evalReport, null, 2), 'utf8');

  let passedCount = 0;
  let failedCount = 0;

  console.log('\n=== BriefReady AI & Verification Test Results ===');
  for (const r of results) {
    const label = r.passed ? 'PASS' : 'FAIL';
    if (r.passed) passedCount++;
    else failedCount++;
    console.log(`[${label}] ${r.name} — ${r.details}`);
  }

  console.log(`\nWrote evaluation JSON to ${outPath}`);
  console.log(`Summary: ${passedCount} passed, ${failedCount} failed (${results.length} total)`);
  if (failedCount > 0) {
    process.exitCode = 1;
  }
}

void main();
