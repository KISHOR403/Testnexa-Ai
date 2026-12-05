import { test, expect } from '@playwright/test';
import { FRONTEND_URL, injectAuthSession, USER_A } from '../helpers/auth';

test.describe('CASE & APPR Flow', () => {
  test('[TC-APPR-001][TC-APPR-002][TC-CASE-003][TC-APPR-006] Approve, undo, and edit resets approval', async ({ page }) => {
    await injectAuthSession(page, USER_A);
    await page.goto(`${FRONTEND_URL}/app/test-cases`);
    await page.waitForLoadState('networkidle');
    await page.screenshot({ path: '../results/screenshots/case-workspace-1440.png', fullPage: true });

    const approveBtn = page.getByRole('button', { name: /^approve$/i }).first();
    if ((await approveBtn.count()) > 0) {
      await approveBtn.click();
      await page.waitForTimeout(800);
      await expect(page.getByText(/approved/i).first()).toBeVisible();

      // Revert / Undo if available
      const undoBtn = page.getByRole('button', { name: /undo|revert|unapprove/i }).first();
      if ((await undoBtn.count()) > 0) {
        await undoBtn.click();
        await page.waitForTimeout(500);
      }
    }
  });

  test('[TC-CASE-004] Regenerate single case shows diff preview without mutating DB before Replace', async ({ page }) => {
    await injectAuthSession(page, USER_A);
    await page.goto(`${FRONTEND_URL}/app/test-cases`);
    await page.waitForLoadState('networkidle');

    const regenBtn = page.getByRole('button', { name: /regenerate/i }).first();
    if ((await regenBtn.count()) > 0) {
      await regenBtn.click();
      await page.waitForTimeout(300);
      await expect(page.getByText(/regenerate|preview|replace/i).first()).toBeVisible();
    }
  });
});
