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

test.describe('BriefReady UI & routes', () => {
  test('role portal chooser renders on / and opens Freelancer Living Quote Beam hero', async ({
    page,
  }) => {
    const health = attachHealthListeners(page);

    const response = await page.goto('/');
    expect(response?.status()).toBe(200);
    await expect(page.getByText("I'm a Freelancer")).toBeVisible();
    await expect(page.getByText("I'm a Client")).toBeVisible();

    await page.getByRole('button', { name: /I'm a Freelancer/i }).click();
    await expect(page.getByText('Living Quote Beam')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Gatekeeper' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Scope Shield' })).toBeVisible();

    await expectHealthyPage(page, health);
  });

  test('Client portal opens Instant Clarity Card hero with interactive options', async ({
    page,
  }) => {
    const health = attachHealthListeners(page);

    await page.goto('/');
    await page.getByRole('button', { name: /I'm a Client/i }).click();
    await expect(page.getByText('Instant Clarity Card')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Next Friday' })).toBeVisible();

    await page.getByRole('button', { name: 'Next Friday' }).click();
    await expect(page.getByText(/Confirmed:/i)).toBeVisible();

    await page.getByRole('button', { name: '2. Live Progress' }).click();
    await expect(page.getByText('Live Project Progress')).toBeVisible();

    await expectHealthyPage(page, health);
  });

  test('intake route (/intake/demo-intake) loads cleanly and survives reload', async ({
    page,
  }) => {
    const health = attachHealthListeners(page);

    const response = await page.goto('/intake/demo-intake');
    expect(response?.status()).toBe(200);
    await expect(page.locator('body')).toBeVisible();

    await page.reload();
    await expect(page.locator('body')).toBeVisible();
    await expectHealthyPage(page, health);
  });

  test('workspace route (/workspace/demo-workspace) loads cleanly and survives reload', async ({
    page,
  }) => {
    const health = attachHealthListeners(page);

    const response = await page.goto('/workspace/demo-workspace');
    expect(response?.status()).toBe(200);
    await expect(page.locator('body')).toBeVisible();

    await page.reload();
    await expect(page.locator('body')).toBeVisible();
    await expectHealthyPage(page, health);
  });
});
