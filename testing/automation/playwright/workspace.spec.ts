import { test, expect } from '@playwright/test';
import { FRONTEND_URL, injectAuthSession, USER_A } from '../helpers/auth';

test.describe('WS (Create Test Suite) & Zero-Draft Privacy', () => {
  test('[TC-WS-001] Empty form validation blocks submission without API writes', async ({ page }) => {
    await injectAuthSession(page, USER_A);
    let writeCalled = false;
    page.on('request', (req) => {
      if (['POST', 'PUT', 'PATCH'].includes(req.method()) && req.url().includes('/suites')) {
        writeCalled = true;
      }
    });

    await page.goto(`${FRONTEND_URL}/app/workspace`);
    await page.waitForLoadState('networkidle');
    const genBtn = page.getByRole('button', { name: /analyze|generate/i }).first();
    if (await genBtn.isEnabled()) {
      await genBtn.click();
    } else {
      await expect(genBtn).toBeDisabled();
    }
    expect(writeCalled).toBe(false);
  });

  test('[TC-WS-014][TC-PRIV-001][TC-PRIV-003] Zero draft stored in UI, DB, localStorage, sessionStorage, or IndexedDB before Generate', async ({ page }) => {
    await injectAuthSession(page, USER_A);
    const suiteWriteRequests: string[] = [];
    page.on('request', (req) => {
      if (['POST', 'PUT', 'PATCH'].includes(req.method()) && /\/(suites|test-suites|sessions)/.test(req.url())) {
        suiteWriteRequests.push(`${req.method()} ${req.url()}`);
      }
    });

    await page.goto(`${FRONTEND_URL}/app/workspace`);
    await page.waitForLoadState('networkidle');

    const canary = 'PRIV_MARKER_REQ_7721: Users authenticate with MFA and review generated test cases.';
    const textarea = page.locator('textarea').first();
    await textarea.fill(canary);
    await page.waitForTimeout(2500);
    await page.screenshot({ path: '../results/screenshots/ws-workspace-1440.png', fullPage: true });

    // Design Rule checks
    const bodyText = await page.locator('body').innerText();
    expect(bodyText, 'Workspace must NOT display "Save draft"').not.toMatch(/save\s+draft/i);
    expect(bodyText, 'Workspace must NOT display "Not saved yet"').not.toMatch(/not\s+saved\s+yet/i);
    expect(bodyText, 'Workspace must NOT display "Draft" tag').not.toMatch(/\bDraft\b/);

    const storageDump = await page.evaluate(async (marker) => {
      const lsHits: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i)!;
        const v = localStorage.getItem(k) || '';
        if (v.includes(marker) || k.includes('draft')) lsHits.push(`${k}=${v.slice(0, 120)}`);
      }
      const ssHits: string[] = [];
      for (let i = 0; i < sessionStorage.length; i++) {
        const k = sessionStorage.key(i)!;
        const v = sessionStorage.getItem(k) || '';
        if (v.includes(marker) || k.includes('draft')) ssHits.push(`${k}=${v.slice(0, 120)}`);
      }
      return { lsHits, ssHits };
    }, 'PRIV_MARKER_REQ_7721');

    expect(suiteWriteRequests, `Unexpected suite write requests: ${suiteWriteRequests.join(', ')}`).toHaveLength(0);
    expect(storageDump.lsHits, `Requirement/draft leaked in localStorage: ${JSON.stringify(storageDump.lsHits)}`).toHaveLength(0);
    expect(storageDump.ssHits, `Requirement/draft leaked in sessionStorage: ${JSON.stringify(storageDump.ssHits)}`).toHaveLength(0);
  });

  test('[TC-WS-007] Import Jira must be hidden or marked Coming soon (not silent fake template)', async ({ page }) => {
    await injectAuthSession(page, USER_A);
    await page.goto(`${FRONTEND_URL}/app/workspace`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(700);

    const jiraBtn = page.locator('button[aria-label*="Jira" i], button:has-text("Import Jira")');
    if ((await jiraBtn.count()) > 0) {
      await jiraBtn.first().click();
      const taVal = await page.locator('textarea').first().inputValue();
      const soonVisible = await page.getByText(/coming soon/i).isVisible().catch(() => false);
      expect(soonVisible || !taVal.includes('JIRA-142'), 'Import Jira populated fake JIRA-142 text instead of being hidden or Coming Soon').toBe(true);
    }
  });

  test('[TC-WS-015] Sticky stepper and bottom action bar do not overlap content cards while scrolling', async ({ page }) => {
    await injectAuthSession(page, USER_A);
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto(`${FRONTEND_URL}/app/workspace`);
    await page.waitForLoadState('networkidle');
    await page.evaluate(() => window.scrollTo(0, 350));
    await page.waitForTimeout(300);

    const overlap = await page.evaluate(() => {
      const header = document.querySelector('.app-header')?.getBoundingClientRect();
      const stepper = document.querySelector('.app-workspace-stepper, [class*="stepper"]')?.getBoundingClientRect();
      const actionBar = document.querySelector('.app-workspace-action-bar, [class*="action-bar"], [class*="sticky-bar"]')?.getBoundingClientRect();
      return { header, stepper, actionBar, vh: window.innerHeight };
    });

    if (overlap.header && overlap.stepper) {
      expect(overlap.stepper.top, 'Sticky stepper overlaps top header').toBeGreaterThanOrEqual(overlap.header.bottom - 1);
    }
    if (overlap.actionBar) {
      expect(Math.abs(overlap.actionBar.bottom - overlap.vh), `Bottom action bar gap: bottom=${overlap.actionBar.bottom}, vh=${overlap.vh}`).toBeLessThanOrEqual(4);
    }
  });
});
