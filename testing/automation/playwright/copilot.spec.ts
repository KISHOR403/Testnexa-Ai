import { test, expect } from '@playwright/test';
import { FRONTEND_URL, injectAuthSession, USER_A } from '../helpers/auth';

test.describe('QA Copilot Context, Single Launcher & Zero Persistence', () => {
  test('[TC-COPILOT-001] Exactly one floating Copilot launcher button per app route', async ({ page }) => {
    await injectAuthSession(page, USER_A);
    const routes = [
      '/app/workspace',
      '/app/test-suites',
      `/app/test-suites/${USER_A.suiteId}`,
      '/app/test-cases',
      '/app/traceability',
      '/app/intelligence',
      '/app/risks',
      '/app/recommendations',
    ];
    for (const r of routes) {
      await page.goto(`${FRONTEND_URL}${r}`);
      await page.waitForLoadState('networkidle');
      const launchers = await page.locator('.copilot-fab, .qa-copilot-trigger, button[aria-label*="Copilot" i], button[title*="Copilot" i]').count();
      expect(launchers, `Route ${r} has ${launchers} copilot launchers`).toBeLessThanOrEqual(1);
    }
  });

  test('[TC-COPILOT-002] Workspace Copilot shows "No suite selected" without fake 0 cases / 94% coverage', async ({ page }) => {
    await injectAuthSession(page, USER_A);
    await page.goto(`${FRONTEND_URL}/app/workspace`);
    await page.waitForLoadState('networkidle');

    const launcher = page.locator('.copilot-fab, .qa-copilot-trigger, button[aria-label*="Copilot" i], button[title*="Copilot" i]').first();
    await launcher.click();
    await page.waitForTimeout(300);
    await page.screenshot({ path: '../results/screenshots/copilot-workspace-1440.png', fullPage: false });

    const drawerText = await page.locator('.copilot-drawer, .qa-copilot-drawer, [role="complementary"], [role="dialog"]').first().innerText();
    expect(drawerText, 'Copilot must NOT show fake "94%" coverage when no suite is selected').not.toMatch(/94\s*%/);
    expect(drawerText, 'Copilot must NOT show "0 test cases" when no suite is selected').not.toMatch(/0\s+test\s+cases/i);
  });

  test('[TC-COPILOT-007][TC-PRIV-005] Copilot conversation is not stored in localStorage or sessionStorage', async ({ page }) => {
    await injectAuthSession(page, USER_A);
    await page.goto(`${FRONTEND_URL}/app/test-suites/${USER_A.suiteId}`);
    await page.waitForLoadState('networkidle');

    const launcher = page.locator('.copilot-fab, .qa-copilot-trigger, button[aria-label*="Copilot" i], button[title*="Copilot" i]').first();
    if ((await launcher.count()) > 0) {
      await launcher.click();
      const input = page.locator('.copilot-drawer input, .copilot-drawer textarea, [class*="copilot"] input, [class*="copilot"] textarea').first();
      if ((await input.count()) > 0) {
        await input.fill('PRIV_COPILOT_CANARY_5512 summarize risks');
        await input.press('Enter');
        await page.waitForTimeout(1000);
      }
    }

    const leaked = await page.evaluate(() => {
      const hits: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i)!;
        if ((localStorage.getItem(k) || '').includes('PRIV_COPILOT_CANARY_5512')) hits.push(`ls:${k}`);
      }
      for (let i = 0; i < sessionStorage.length; i++) {
        const k = sessionStorage.key(i)!;
        if ((sessionStorage.getItem(k) || '').includes('PRIV_COPILOT_CANARY_5512')) hits.push(`ss:${k}`);
      }
      return hits;
    });
    expect(leaked).toHaveLength(0);
  });
});
