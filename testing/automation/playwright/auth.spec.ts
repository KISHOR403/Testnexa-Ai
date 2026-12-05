import { test, expect } from '@playwright/test';
import { FRONTEND_URL, USER_A } from '../helpers/auth';

test.describe('AUTH & Login Layout', () => {
  test('[TC-AUTH-003] Login with valid credentials redirects to /app/workspace', async ({ page }) => {
    await page.goto(`${FRONTEND_URL}/login`);
    await page.locator('input[type="email"], input[name="email"]').fill(USER_A.email);
    await page.locator('input[type="password"], input[name="password"]').first().fill(USER_A.password);
    await page.locator('button[type="submit"]').click();
    await expect(page).toHaveURL(/\/app\/workspace/, { timeout: 15_000 });
    const token = await page.evaluate(() => localStorage.getItem('testnexa_token'));
    expect(token).toBeTruthy();
  });

  test('[TC-AUTH-006] Logout clears auth state and redirects to /login', async ({ page }) => {
    await page.goto(`${FRONTEND_URL}/login`);
    await page.locator('input[type="email"], input[name="email"]').fill(USER_A.email);
    await page.locator('input[type="password"], input[name="password"]').first().fill(USER_A.password);
    await page.locator('button[type="submit"]').click();
    await expect(page).toHaveURL(/\/app\/workspace/, { timeout: 15_000 });

    await page.locator('.app-sidebar__user-btn').click();
    await page.getByRole('button', { name: /sign out/i }).click();
    await expect(page).toHaveURL(/\/login/, { timeout: 15_000 });
    const token = await page.evaluate(() => localStorage.getItem('testnexa_token'));
    expect(token).toBeFalsy();
  });

  test('[TC-AUTH-013] Return URL (?next=) blocks external/protocol-relative open redirects', async ({ page }) => {
    await page.goto(`${FRONTEND_URL}/login?next=https://evil.example`);
    await page.locator('input[type="email"], input[name="email"]').fill(USER_A.email);
    await page.locator('input[type="password"], input[name="password"]').first().fill(USER_A.password);
    await page.locator('button[type="submit"]').click();
    await expect(page).toHaveURL(/http:\/\/localhost:5173\/app\//, { timeout: 15_000 });
    expect(page.url()).not.toContain('evil.example');
  });

  test('[TC-AUTH-015][TC-RESP-013] Login page supports keyboard submit and has no vertical column scrollbar divider', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`${FRONTEND_URL}/login`);
    await page.waitForLoadState('networkidle');
    await page.screenshot({ path: '../results/screenshots/auth-login-1440.png', fullPage: false });

    const scrollCheck = await page.evaluate(() => {
      const results: Array<{ cls: string; clientH: number; scrollH: number }> = [];
      document.querySelectorAll('div, section, main').forEach((el) => {
        const cs = getComputedStyle(el);
        if ((cs.overflowY === 'auto' || cs.overflowY === 'scroll') && el.scrollHeight > el.clientHeight + 2) {
          results.push({ cls: el.className?.toString() || el.tagName, clientH: el.clientHeight, scrollH: el.scrollHeight });
        }
      });
      return results;
    });
    expect(scrollCheck, `Unexpected internal scrollbars on /login: ${JSON.stringify(scrollCheck)}`).toHaveLength(0);

    await page.locator('input[type="email"], input[name="email"]').focus();
    await page.keyboard.type(USER_A.email);
    await page.keyboard.press('Tab');
    await page.keyboard.type(USER_A.password);
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/app\/workspace/, { timeout: 15_000 });
  });
});
