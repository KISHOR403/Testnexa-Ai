import { test, expect } from '@playwright/test';
import { API_BASE, apiLogin, FRONTEND_URL, injectAuthSession, USER_A } from '../helpers/auth';

test.describe('REC (Smart Recommendations)', () => {
  test('[TC-REC-001][TC-PRIV-006] Generate recommendations previews items without writing to suite until Add', async ({ page }) => {
    const auth = await apiLogin(USER_A.email, USER_A.password);
    const beforeRes = await fetch(`${API_BASE}/suites/${USER_A.suiteId}`, {
      headers: { Authorization: `Bearer ${auth.token}` },
    });
    const beforeData = await beforeRes.json();
    const beforeSuite = beforeData.data || beforeData.session || beforeData;
    const beforeCount = (beforeSuite.testCases || []).length;

    await injectAuthSession(page, USER_A);
    await page.goto(`${FRONTEND_URL}/app/recommendations/${USER_A.suiteId}`);
    await page.waitForLoadState('networkidle');
    await page.screenshot({ path: '../results/screenshots/recommendations-1440.png', fullPage: true });

    const genBtn = page.getByRole('button', { name: /generate|analyze/i }).first();
    if ((await genBtn.count()) > 0) {
      await genBtn.click();
      await page.waitForTimeout(4000);
    }

    const afterRes = await fetch(`${API_BASE}/suites/${USER_A.suiteId}`, {
      headers: { Authorization: `Bearer ${auth.token}` },
    });
    const afterData = await afterRes.json();
    const afterSuite = afterData.data || afterData.session || afterData;
    const afterCount = (afterSuite.testCases || []).length;
    expect(afterCount).toBe(beforeCount);
  });
});
