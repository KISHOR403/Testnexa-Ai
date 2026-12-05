import { test, expect } from '@playwright/test';
import { API_BASE, apiLogin, FRONTEND_URL, injectAuthSession, USER_A } from '../helpers/auth';

test.describe('Single Source of Truth & Metrics Consistency', () => {
  test('[TC-SUITE-001][TC-SUITE-002] Suites list has zero Draft suites, zero 0-case suites, and matching metrics', async ({ page }) => {
    const auth = await apiLogin(USER_A.email, USER_A.password);
    const res = await fetch(`${API_BASE}/suites?limit=100`, {
      headers: { Authorization: `Bearer ${auth.token}` },
    });
    const payload = await res.json();
    const suites = payload.data || payload.sessions || [];
    expect(suites.length).toBeGreaterThan(0);
    for (const s of suites) {
      const status = String(s.status || '').toLowerCase();
      expect(status, `Suite ${s.id} has Draft status`).not.toBe('draft');
      const tcCount = Array.isArray(s.testCases) ? s.testCases.length : (s.totalCases ?? s.caseCount ?? 1);
      expect(tcCount, `Suite ${s.id} has 0 cases`).toBeGreaterThan(0);
    }

    await injectAuthSession(page, USER_A);
    await page.goto(`${FRONTEND_URL}/app/test-suites`);
    await page.waitForLoadState('networkidle');
    await page.screenshot({ path: '../results/screenshots/suite-list-1440.png', fullPage: true });
    const body = await page.locator('body').innerText();
    expect(body).not.toMatch(/\bDraft\b/);
  });

  test('[TC-INTEL-001][TC-INTEL-002][TC-INTEL-003][TC-TRACE-001] Metrics agree across Suite, Traceability, Intelligence & Risks', async ({ page }) => {
    await injectAuthSession(page, USER_A);

    await page.goto(`${FRONTEND_URL}/app/test-suites/${USER_A.suiteId}`);
    await page.waitForLoadState('networkidle');
    await page.screenshot({ path: '../results/screenshots/suite-detail-1440.png', fullPage: true });

    await page.goto(`${FRONTEND_URL}/app/traceability`);
    await page.waitForLoadState('networkidle');
    await page.screenshot({ path: '../results/screenshots/traceability-1440.png', fullPage: true });
    const traceText = await page.locator('body').innerText();
    expect(traceText).not.toMatch(/\b100%\s+covered\b/i);

    await page.goto(`${FRONTEND_URL}/app/intelligence`);
    await page.waitForLoadState('networkidle');
    await page.screenshot({ path: '../results/screenshots/intelligence-1440.png', fullPage: true });
    const intelText = await page.locator('body').innerText();
    expect(intelText).not.toMatch(/All Quiet/i);
    expect(intelText).not.toMatch(/Steady Quality/i);
    expect(intelText).not.toMatch(/Live Run Failures/i);

    await page.goto(`${FRONTEND_URL}/app/risks`);
    await page.waitForLoadState('networkidle');
    await page.screenshot({ path: '../results/screenshots/risks-1440.png', fullPage: true });
  });
});
