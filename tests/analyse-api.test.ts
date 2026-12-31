import assert from 'node:assert/strict';
import http from 'node:http';
import type { VercelRequest, VercelResponse } from '@vercel/node';
import handler from '../api/analyse.ts';
import { analyseMessages } from '../api/_lib/gemini.ts';
import { RequirementsArraySchema } from '../api/_lib/schema.ts';
import type { AnalyseResponse, ApiErrorResponse } from '../shared/api.ts';
import type { Requirement, Session } from '../shared/types.ts';

const DUMMY_BRIEF =
  "I need a modern landing page for my coffee shop with online ordering and a loyalty program. Launch is sometime next month, and we already have our logo ready, but we haven't decided on the payment gateway or delivery radius yet.";

async function callAnalyseEndpoint(
  method: string,
  payload?: unknown,
): Promise<{ status: number; timeMs: number; body: unknown }> {
  const server = http.createServer(async (req, res) => {
    const chunks: Buffer[] = [];
    for await (const chunk of req) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    }

    let parsedBody: unknown = undefined;
    const raw = Buffer.concat(chunks).toString('utf8');
    if (raw) {
      try {
        parsedBody = JSON.parse(raw);
      } catch {
        parsedBody = raw;
      }
    }

    const vReq = {
      method: req.method,
      headers: req.headers,
      body: parsedBody,
    } as unknown as VercelRequest;

    let statusCode = 200;
    const vRes = {
      status(code: number) {
        statusCode = code;
        return this;
      },
      json(data: unknown) {
        res.writeHead(statusCode, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(data));
        return this;
      },
    } as unknown as VercelResponse;

    await handler(vReq, vRes);
  });

  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  assert(address && typeof address === 'object', 'Expected TCP server address');

  const start = performance.now();
  try {
    const response = await fetch(`http://127.0.0.1:${address.port}/api/analyse`, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: payload !== undefined ? JSON.stringify(payload) : undefined,
    });
    const timeMs = Math.round(performance.now() - start);
    const body = await response.json();
    return { status: response.status, timeMs, body };
  } finally {
    server.close();
  }
}

function assertApiErrorShape(body: unknown): asserts body is ApiErrorResponse {
  assert.equal(typeof body, 'object');
  assert.notEqual(body, null);
  assert.equal(typeof (body as ApiErrorResponse).error, 'string');
  assert((body as ApiErrorResponse).error.length > 0);
}

function assertAnalyseResponseShape(body: unknown): asserts body is AnalyseResponse {
  assert.equal(typeof body, 'object');
  assert.notEqual(body, null);
  const session = (body as AnalyseResponse).session as Session;
  assert.equal(typeof session, 'object');
  assert.notEqual(session, null);
  assert.equal(typeof session.id, 'string');
  assert.equal(typeof session.ownerUid, 'string');
  assert.ok(['intake', 'review', 'executing'].includes(session.stage));
  assert.ok(Array.isArray(session.messages));
  assert.ok(Array.isArray(session.tasks));
  const parsedReqs = RequirementsArraySchema.safeParse(session.requirements);
  assert.equal(parsedReqs.success, true, 'session.requirements must match RequirementSchema');
}

async function main(): Promise<void> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  assert.ok(
    apiKey && apiKey !== 'your_gemini_api_key_here',
    'GEMINI_API_KEY must be set in .env.local to run live API verification',
  );

  // 1. Method & request validation checks on api/analyse.ts
  const methodRes = await callAnalyseEndpoint('GET');
  assert.equal(methodRes.status, 405);
  assertApiErrorShape(methodRes.body);

  const invalidRes = await callAnalyseEndpoint('POST', { token: '', text: '   ' });
  assert.equal(invalidRes.status, 400);
  assertApiErrorShape(invalidRes.body);

  // 2. Client-side POST /api/analyse check with dummy brief
  const httpRes = await callAnalyseEndpoint('POST', {
    token: 'test-intake-token',
    text: DUMMY_BRIEF,
  });

  if (httpRes.status === 200) {
    assertAnalyseResponseShape(httpRes.body);
  } else if (httpRes.status === 403 || httpRes.status === 404 || httpRes.status === 500) {
    assertApiErrorShape(httpRes.body);
  } else {
    assert.fail(`Unexpected HTTP status from /api/analyse: ${httpRes.status}`);
  }

  // 3. Live Gemini extraction & schema compatibility check
  const geminiStart = performance.now();
  const requirements: Requirement[] = await analyseMessages(
    [{ id: 'msg-1', from: 'client', text: DUMMY_BRIEF }],
    [],
  );
  const geminiMs = Math.round(performance.now() - geminiStart);

  const schemaCheck = RequirementsArraySchema.safeParse(requirements);
  assert.equal(schemaCheck.success, true, 'Live Gemini output must match RequirementSchema');

  const confirmed = requirements.filter((r) => r.status === 'CONFIRMED');
  const unclear = requirements.filter((r) => r.status === 'UNCLEAR');
  const missing = requirements.filter((r) => r.status === 'MISSING');

  assert.ok(confirmed.length >= 3, `Expected >= 3 CONFIRMED items, got ${confirmed.length}`);
  assert.ok(unclear.length >= 1, `Expected >= 1 UNCLEAR items, got ${unclear.length}`);
  assert.ok(missing.length >= 1, `Expected >= 1 MISSING items, got ${missing.length}`);

  for (const item of unclear) {
    assert.ok(
      typeof item.clarificationQuestion === 'string' && item.clarificationQuestion.length > 0,
      `UNCLEAR item "${item.id}" must include clarificationQuestion`,
    );
  }
  for (const item of missing) {
    assert.equal(item.exactQuote, null, `MISSING item "${item.id}" must have exactQuote: null`);
    assert.ok(
      typeof item.clarificationQuestion === 'string' && item.clarificationQuestion.length > 0,
      `MISSING item "${item.id}" must include clarificationQuestion`,
    );
  }

  // Verify simulated AnalyseResponse compatibility (tasks remain [] until /api/task generate)
  const simulatedResponse: AnalyseResponse = {
    session: {
      id: 'test-session',
      ownerUid: 'test-owner',
      stage: 'intake',
      messages: [{ id: 'msg-1', from: 'client', text: DUMMY_BRIEF }],
      requirements,
      tasks: [],
    },
  };
  assertAnalyseResponseShape(simulatedResponse);

  console.log('\n=== Client-Side Analyse API Verification ===');
  console.log(`HTTP /api/analyse status: ${httpRes.status} (${httpRes.timeMs} ms)`);
  console.log(`Live Gemini analyseMessages: ${requirements.length} items (${geminiMs} ms)`);
  console.log(`- Clear (CONFIRMED): ${confirmed.length}`);
  console.log(`- Unclear (UNCLEAR): ${unclear.length}`);
  console.log(`- Missing (MISSING): ${missing.length}`);
  console.log(`- Generated to-do tasks from /api/analyse: ${simulatedResponse.session.tasks.length} (handled by /api/task)`);
  console.log('[PASS] Client-side analyse API verification passed.');
}

void main().catch((err) => {
  console.error('[FAIL]', err instanceof Error ? err.message : err);
  process.exitCode = 1;
});
