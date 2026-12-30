import { expect, test, type Page } from '@playwright/test';

interface PageHealth {
  consoleErrors: string[];
  pageErrors: string[];
  failedRequests: string[];
}

function attachHealthListeners(page: Page): PageHealth {
  const health: PageHealth = {
    consoleErrors: [],
    pageErrors: [],
    failedRequests: [],
  };

  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      health.consoleErrors.push(msg.text());
    }
  });

  page.on('pageerror', (err) => {
    health.pageErrors.push(err.message);
  });

  page.on('response', (res) => {
    if (res.status() >= 400 && !res.url().includes('/api/')) {
      health.failedRequests.push(`${res.status()} ${res.url()}`);
    }
  });

  return health;
}

async function expectHealthyPage(page: Page, health: PageHealth) {
  expect(health.consoleErrors, 'Console errors detected').toEqual([]);
  expect(health.pageErrors, 'Uncaught page errors detected').toEqual([]);
  expect(health.failedRequests, 'Failed network requests detected').toEqual([]);

  const hasHorizontalOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth,
  );
  expect(hasHorizontalOverflow, 'Horizontal overflow detected').toBe(false);
}

test.describe('BriefReady routes and baseline health', () => {
  test('home route (/) renders without errors or overflow', async ({ page }) => {
    const health = attachHealthListeners(page);

    const response = await page.goto('/');
    expect(response?.status()).toBe(200);
    await expect(page.getByRole('heading', { name: 'BriefReady' })).toBeVisible();
    await expect(page.getByText('Scaffold placeholder — Home')).toBeVisible();

    await expectHealthyPage(page, health);
  });

  test('intake route (/intake/:token) renders token cleanly on direct load and reload', async ({
    page,
  }) => {
    const health = attachHealthListeners(page);
    const token = 'demo-intake-123';

    const response = await page.goto(`/intake/${token}`);
    expect(response?.status()).toBe(200);
    await expect(page.getByRole('heading', { name: 'Intake' })).toBeVisible();
    await expect(page.getByText(`Session token: ${token}`)).toBeVisible();

    await page.reload();
    await expect(page.getByRole('heading', { name: 'Intake' })).toBeVisible();
    await expect(page.getByText(`Session token: ${token}`)).toBeVisible();

    await expectHealthyPage(page, health);
  });

  test('workspace route (/workspace/:token) renders token cleanly on direct load and reload', async ({
    page,
  }) => {
    const health = attachHealthListeners(page);
    const token = 'demo-workspace-456';

    const response = await page.goto(`/workspace/${token}`);
    expect(response?.status()).toBe(200);
    await expect(page.getByRole('heading', { name: 'Workspace' })).toBeVisible();
    await expect(page.getByText(`Session token: ${token}`)).toBeVisible();

    await page.reload();
    await expect(page.getByRole('heading', { name: 'Workspace' })).toBeVisible();
    await expect(page.getByText(`Session token: ${token}`)).toBeVisible();

    await expectHealthyPage(page, health);
  });

  test('client-side navigation works across routes', async ({ page }) => {
    const health = attachHealthListeners(page);

    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'BriefReady' })).toBeVisible();

    await page.goto('/intake/nav-test');
    await expect(page.getByRole('heading', { name: 'Intake' })).toBeVisible();

    await page.goto('/workspace/nav-test');
    await expect(page.getByRole('heading', { name: 'Workspace' })).toBeVisible();

    await page.goBack();
    await expect(page.getByRole('heading', { name: 'Intake' })).toBeVisible();

    await page.goForward();
    await expect(page.getByRole('heading', { name: 'Workspace' })).toBeVisible();

    await expectHealthyPage(page, health);
  });
});

test.describe('API stub verification (opt-in when API server is running)', () => {
  const API_BASE = process.env.QA_API_BASE_URL;

  test.skip(!API_BASE, 'Set QA_API_BASE_URL (e.g. http://127.0.0.1:3000 from vercel dev) to test /api stubs');

  test('API endpoints return 501 Not Implemented during scaffold phase', async ({ request }) => {
    const endpoints: Array<{ method: 'GET' | 'POST'; path: string }> = [
      { method: 'POST', path: '/api/sessions' },
      { method: 'GET', path: '/api/session?token=test' },
      { method: 'POST', path: '/api/analyse' },
      { method: 'POST', path: '/api/answer' },
      { method: 'POST', path: '/api/submit' },
      { method: 'POST', path: '/api/requirement' },
      { method: 'POST', path: '/api/task' },
    ];

    for (const ep of endpoints) {
      const res =
        ep.method === 'GET'
          ? await request.get(`${API_BASE}${ep.path}`)
          : await request.post(`${API_BASE}${ep.path}`, { data: {} });
      expect(res.status(), `${ep.method} ${ep.path}`).toBe(501);
    }
  });
});
