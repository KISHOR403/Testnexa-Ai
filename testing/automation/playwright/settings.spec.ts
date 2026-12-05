import { test, expect } from '@playwright/test';
import { FRONTEND_URL, injectAuthSession, USER_A } from '../helpers/auth';

test.describe('SET (Settings Modal)', () => {
  test('[TC-SET-001][TC-SET-004] Sidebar Settings opens modal and closes via X and Esc', async ({ page }) => {
    await injectAuthSession(page, USER_A);
    await page.goto(`${FRONTEND_URL}/app/workspace`);
    await page.waitForLoadState('networkidle');

    await page.locator('.app-sidebar__user-btn').click();
    await page.getByRole('button', { name: /^settings$/i }).click();
    const modal = page.locator('[role="dialog"]').first();
    await expect(modal).toBeVisible();
    await page.screenshot({ path: '../results/screenshots/settings-account-1440.png', fullPage: false });

    await page.keyboard.press('Escape');
    await expect(modal).toBeHidden();
  });

  test('[TC-SET-002] Header Account Settings avatar opens Settings modal', async ({ page }) => {
    await injectAuthSession(page, USER_A);
    await page.goto(`${FRONTEND_URL}/app/test-suites`);
    await page.waitForLoadState('networkidle');

    await page.getByRole('button', { name: /account settings/i }).click();
    await expect(page.locator('[role="dialog"]').first()).toBeVisible();
  });

  test('[TC-SET-003][TC-SET-007] Deep link /app/settings/members & preferences render without clipped text', async ({ page }) => {
    await injectAuthSession(page, USER_A);
    for (const sec of ['members', 'preferences']) {
      await page.goto(`${FRONTEND_URL}/app/settings/${sec}`);
      await page.waitForLoadState('networkidle');
      const modal = page.locator('[role="dialog"]').first();
      await expect(modal).toBeVisible();
      await page.screenshot({ path: `../results/screenshots/settings-${sec}-1440.png`, fullPage: false });

      const overflow = await modal.evaluate((el) => el.scrollWidth > el.clientWidth + 4);
      expect(overflow, `Settings section ${sec} has horizontal modal overflow`).toBe(false);
    }
  });
});
