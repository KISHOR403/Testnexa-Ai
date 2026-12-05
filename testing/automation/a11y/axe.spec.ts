import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { FRONTEND_URL, injectAuthSession, USER_A } from '../helpers/auth';

const PUBLIC_ROUTES = ['/', '/login', '/help', '/help/getting-started/create-your-first-test-suite'];
const APP_ROUTES = [
  '/app/workspace',
  '/app/test-suites',
  `/app/test-suites/${USER_A.suiteId}`,
  '/app/test-cases',
  '/app/traceability',
  '/app/intelligence',
  '/app/risks',
  '/app/recommendations',
  '/app/cicd',
  '/app/runs',
];

const VIEWPORTS = [
  { name: '390x844', width: 390, height: 844 },
  { name: '1440x900', width: 1440, height: 900 },
];

test.describe('Accessibility (axe-core) Audits at 390 and 1440', () => {
  test('[TC-A11Y-001] Public pages have zero serious/critical axe violations', async ({ page }) => {
    const failures: string[] = [];
    for (const vp of VIEWPORTS) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      for (const route of PUBLIC_ROUTES) {
        await page.goto(`${FRONTEND_URL}${route}`);
        await page.waitForLoadState('networkidle');
        const results = await new AxeBuilder({ page }).analyze();
        const serious = results.violations.filter((v) => ['serious', 'critical'].includes(v.impact || ''));
        if (serious.length > 0) {
          failures.push(`${route} @ ${vp.name}: ${serious.map((v) => `${v.id}(${v.impact}, nodes=${v.nodes.length})`).join(', ')}`);
        }
      }
    }
    expect(failures, failures.join('\n')).toHaveLength(0);
  });

  test('[TC-A11Y-002][TC-A11Y-003] App pages have zero serious/critical axe violations', async ({ page }) => {
    test.setTimeout(180_000);
    await injectAuthSession(page, USER_A);
    const failures: string[] = [];
    for (const vp of VIEWPORTS) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      for (const route of APP_ROUTES) {
        await page.goto(`${FRONTEND_URL}${route}`);
        await page.waitForLoadState('networkidle');
        const results = await new AxeBuilder({ page }).analyze();
        const serious = results.violations.filter((v) => ['serious', 'critical'].includes(v.impact || ''));
        if (serious.length > 0) {
          failures.push(`${route} @ ${vp.name}: ${serious.map((v) => `${v.id}(${v.impact}, nodes=${v.nodes.length})`).join(', ')}`);
        }
      }
    }
    expect(failures, failures.join('\n')).toHaveLength(0);
  });
});
