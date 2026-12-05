import { test, expect } from '@playwright/test';
import { FRONTEND_URL, injectAuthSession, USER_A } from '../helpers/auth';

test.describe('SHELL Navigation, Breadcrumbs & Title Framing', () => {
  test('[TC-SHELL-001][TC-SHELL-002] Sidebar items reachable without overlap, no duplicate CI/CD, Maintenance present', async ({ page }) => {
    await injectAuthSession(page, USER_A);
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto(`${FRONTEND_URL}/app/workspace`);
    await page.waitForLoadState('networkidle');

    const audit = await page.evaluate(() => {
      const items = Array.from(document.querySelectorAll('.app-sidebar__item'));
      const cicdCount = items.filter((el) => /ci\/cd/i.test(el.textContent || '')).length;
      const maintItem = items.find((el) => /maintenance/i.test(el.textContent || ''));
      const userBtn = document.querySelector('.app-sidebar__user-btn')?.getBoundingClientRect();
      const newBtn = document.querySelector('.app-sidebar__new-btn')?.getBoundingClientRect();

      const obscured: string[] = [];
      for (const el of items) {
        const r = el.getBoundingClientRect();
        if (r.height === 0) continue;
        const cx = r.left + r.width / 2;
        const cy = r.top + r.height / 2;
        const topEl = document.elementFromPoint(cx, cy);
        if (topEl && !el.contains(topEl) && !topEl.contains(el)) {
          obscured.push(`${el.textContent?.trim()} obscured by ${topEl.className || topEl.tagName}`);
        }
      }
      return { cicdCount, hasMaint: Boolean(maintItem), obscured, userBtn, newBtn };
    });

    expect(audit.cicdCount, 'Duplicate CI/CD items in sidebar').toBe(1);
    expect(audit.hasMaint, 'Maintenance item missing from sidebar').toBe(true);
    expect(audit.obscured, `Obscured sidebar items: ${JSON.stringify(audit.obscured)}`).toHaveLength(0);
  });

  test('[TC-SHELL-003][TC-SHELL-004][TC-SHELL-005] Active outline unique, single breadcrumb without "Application", h1 not clipped under top bar', async ({ page }) => {
    await injectAuthSession(page, USER_A);
    const routes = [
      '/app/workspace',
      '/app/test-suites',
      '/app/test-cases',
      '/app/runs',
      '/app/intelligence',
      '/app/quality-insights',
      '/app/coverage',
      '/app/risks',
      '/app/traceability',
      '/app/failure-trends',
      '/app/recommendations',
      '/app/maintenance',
      '/app/cicd',
    ];

    const failures: string[] = [];
    for (const r of routes) {
      await page.goto(`${FRONTEND_URL}${r}`);
      await page.waitForLoadState('networkidle');
      const res = await page.evaluate(() => {
        const activeItems = Array.from(document.querySelectorAll('.app-sidebar__item.active')).map((e) => e.textContent?.trim());
        const breadcrumbs = document.querySelectorAll('.app-header__breadcrumbs, [aria-label*="breadcrumb" i]').length;
        const headerCrumb = document.querySelector('.app-header__breadcrumbs')?.textContent?.trim() || '';
        const headerBox = document.querySelector('.app-header')?.getBoundingClientRect();
        const h1 = document.querySelector('main h1')?.getBoundingClientRect();
        return { activeItems, breadcrumbs, headerCrumb, headerBottom: headerBox?.bottom ?? 0, h1Top: h1?.top ?? 999 };
      });
      if (res.activeItems.length > 1) failures.push(`${r}: multiple active items ${JSON.stringify(res.activeItems)}`);
      if (res.breadcrumbs !== 1) failures.push(`${r}: breadcrumb count=${res.breadcrumbs}`);
      if (res.headerCrumb === 'Application' || res.headerCrumb.startsWith('Application')) {
        failures.push(`${r}: breadcrumb displays forbidden "Application" label`);
      }
      if (res.h1Top < res.headerBottom - 1) {
        failures.push(`${r}: h1.top (${res.h1Top}) clipped under header.bottom (${res.headerBottom})`);
      }
    }
    expect(failures, failures.join('\n')).toHaveLength(0);
  });
});
