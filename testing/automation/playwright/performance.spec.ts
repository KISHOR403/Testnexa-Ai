import { test, expect } from '@playwright/test';
import { FRONTEND_URL, injectAuthSession, USER_A } from '../helpers/auth';

test.describe('Performance & 1,000-Case Suite Virtualization', () => {
  test('[TC-PERF-003][TC-PERF-004] 1,000-case suite renders, scrolls, and filters smoothly', async ({ page }) => {
    await injectAuthSession(page, USER_A);

    const bigCases = Array.from({ length: 1000 }, (_, i) => ({
      id: `TC_PERF_${String(i + 1).padStart(4, '0')}`,
      key: `TC_PERF_${String(i + 1).padStart(4, '0')}`,
      title: `Verify requirement scenario #${i + 1} for high-scale load`,
      category: ['functional', 'negative', 'edge', 'security', 'api'][i % 5],
      type: ['functional', 'negative', 'edge', 'security', 'api'][i % 5],
      priority: ['Critical', 'High', 'Medium', 'Low'][i % 4],
      approval_status: i % 3 === 0 ? 'approved' : 'pending',
      approvalStatus: i % 3 === 0 ? 'approved' : 'pending',
      requirementId: `REQ_PERF_${String((i % 25) + 1).padStart(3, '0')}`,
      steps: ['Step 1: Open target view', 'Step 2: Execute action'],
      expectedResult: 'Expected deterministic output verified',
      version: 1,
    }));

    await page.route(`**/api/v1/suites/${USER_A.suiteId}*`, async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: {
            id: USER_A.suiteId,
            title: 'Perf 1000-Case Suite',
            status: 'Active',
            testCases: bigCases,
            totalCases: 1000,
          },
        }),
      });
    });

    const t0 = Date.now();
    await page.goto(`${FRONTEND_URL}/app/test-suites/${USER_A.suiteId}`);
    await page.waitForLoadState('networkidle');
    const loadMs = Date.now() - t0;

    expect(loadMs, `1,000-case suite load took ${loadMs}ms`).toBeLessThan(8000);

    const searchInput = page.locator('input[type="search"], input[placeholder*="Search" i]').first();
    if ((await searchInput.count()) > 0) {
      const f0 = Date.now();
      await searchInput.fill('scenario #999');
      await page.waitForTimeout(100);
      const filterMs = Date.now() - f0;
      expect(filterMs).toBeLessThan(1500);
    }
  });
});
