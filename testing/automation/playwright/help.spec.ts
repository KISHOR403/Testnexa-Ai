import { test, expect } from '@playwright/test';
import { FRONTEND_URL } from '../helpers/auth';

test.describe('HELP Center', () => {
  test('[TC-HELP-001][TC-HELP-005][TC-HELP-011] Help Hub links, signed-out Sign in, and no removed-feature claims', async ({ page }) => {
    await page.goto(`${FRONTEND_URL}/help`);
    await page.waitForLoadState('networkidle');
    await page.screenshot({ path: '../results/screenshots/help-hub-1440.png', fullPage: true });

    const bodyText = await page.locator('body').innerText();
    expect(bodyText).not.toMatch(/restore previous sessions/i);
    expect(bodyText).not.toMatch(/saved to workspace history automatically/i);
    await expect(page.getByRole('link', { name: /sign in/i }).first()).toBeVisible();

    const hrefs = await page.evaluate(() =>
      Array.from(document.querySelectorAll('a[href^="/help/"]')).map((a) => a.getAttribute('href')!)
    );
    const uniqueHrefs = Array.from(new Set(hrefs)).slice(0, 15);
    expect(uniqueHrefs.length).toBeGreaterThan(0);

    for (const h of uniqueHrefs) {
      await page.goto(`${FRONTEND_URL}${h}`);
      await page.waitForLoadState('domcontentloaded');
      const txt = await page.locator('body').innerText();
      expect(txt, `Dead help link ${h}`).not.toMatch(/404|not found/i);
    }
  });

  test('[TC-HELP-003][TC-HELP-004] Help search finds articles and escapes XSS no-results query', async ({ page }) => {
    await page.goto(`${FRONTEND_URL}/help`);
    await page.waitForLoadState('networkidle');
    const searchInput = page.locator('input[type="search"], input[placeholder*="Search" i]').first();
    await searchInput.fill('traceability');
    await searchInput.press('Enter');
    await page.waitForTimeout(500);
    await expect(page.getByText(/traceability/i).first()).toBeVisible();

    await page.goto(`${FRONTEND_URL}/help/search?q=${encodeURIComponent('<img src=x onerror=window.__xss=1>')}`);
    await page.waitForTimeout(500);
    const xss = await page.evaluate(() => (window as any).__xss);
    expect(xss).toBeUndefined();
  });

  test('[TC-HELP-007] Status badge reflects /api/v1/status failure honestly', async ({ page }) => {
    await page.route('**/api/v1/status*', (route) =>
      route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ status: 'down' }) })
    );
    await page.goto(`${FRONTEND_URL}/help`);
    await page.waitForLoadState('networkidle');
    const txt = await page.locator('body').innerText();
    expect(txt, 'Status badge falsely shows All systems operational when /status returns 503').not.toMatch(/All systems operational/i);
  });
});
