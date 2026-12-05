import { test, expect } from '@playwright/test';
import { FRONTEND_URL, injectAuthSession, USER_A } from '../helpers/auth';

test.describe('RUNS Feature Flag Off -> Coming Soon Dialog', () => {
  test('[TC-RUNS-001][TC-RUNS-010] /app/runs Run buttons open Coming Soon dialog with zero run API calls and Esc/Got it closes', async ({ page }) => {
    await injectAuthSession(page, USER_A);
    const runCalls: string[] = [];
    page.on('request', (req) => {
      if (req.method() !== 'GET' && /\/api\/v1\/(runs|test-runs)/.test(req.url())) {
        runCalls.push(`${req.method()} ${req.url()}`);
      }
    });

    await page.goto(`${FRONTEND_URL}/app/runs`);
    await page.waitForLoadState('networkidle');
    await page.screenshot({ path: '../results/screenshots/runs-page-1440.png', fullPage: true });

    const runBtn = page.getByRole('button', { name: /new test run|run test|start run|execute/i }).first();
    if ((await runBtn.count()) > 0) {
      await runBtn.click();
      await expect(page.getByText(/coming soon/i).first()).toBeVisible();
      expect(runCalls).toHaveLength(0);
      await page.keyboard.press('Escape');
      await expect(page.locator('[role="dialog"]')).toHaveCount(0);
    }
  });

  test('[TC-RUNS-002] Suites list row Run button opens Coming Soon dialog with zero run API calls', async ({ page }) => {
    await injectAuthSession(page, USER_A);
    const runCalls: string[] = [];
    page.on('request', (req) => {
      if (req.method() !== 'GET' && /\/api\/v1\/(runs|test-runs)/.test(req.url())) {
        runCalls.push(`${req.method()} ${req.url()}`);
      }
    });

    await page.goto(`${FRONTEND_URL}/app/test-suites`);
    await page.waitForLoadState('networkidle');
    const rowRun = page.locator('.ts-btn-mini-run, .run-button').first();
    await expect(rowRun).toBeVisible();
    await rowRun.click();
    await expect(page.getByTestId('coming-soon-dialog')).toBeVisible();
    expect(runCalls).toHaveLength(0);
  });

  test('[TC-RUNS-003][TC-RUNS-004] Suite detail & Test Cases Run triggers open Coming Soon dialog', async ({ page }) => {
    await injectAuthSession(page, USER_A);
    const runCalls: string[] = [];
    page.on('request', (req) => {
      if (req.method() !== 'GET' && /\/api\/v1\/(runs|test-runs)/.test(req.url())) {
        runCalls.push(`${req.method()} ${req.url()}`);
      }
    });

    await page.goto(`${FRONTEND_URL}/app/test-suites/${USER_A.suiteId}`);
    await page.waitForLoadState('networkidle');
    const detailRun = page.locator('button.run-button:has-text("Run suite")').first();
    await expect(detailRun).toBeVisible();
    await detailRun.click();
    await expect(page.getByTestId('coming-soon-dialog')).toBeVisible();
    await page.keyboard.press('Escape');

    await page.goto(`${FRONTEND_URL}/app/test-cases`);
    await page.waitForLoadState('networkidle');
    const caseRun = page.locator('button.run-button, button:has-text("Execute Manually"), button:has-text("Configure Playwright")').first();
    if ((await caseRun.count()) > 0) {
      await caseRun.click();
      await expect(page.getByTestId('coming-soon-dialog')).toBeVisible();
    }
    expect(runCalls).toHaveLength(0);
  });

  test('[TC-RUNS-006] /app/test-runs/new redirects and opens Coming Soon dialog', async ({ page }) => {
    await injectAuthSession(page, USER_A);
    await page.goto(`${FRONTEND_URL}/app/test-runs/new`);
    await expect(page).toHaveURL(/\/app\/runs/);
    await expect(page.getByText(/coming soon/i).first()).toBeVisible();
  });
});
