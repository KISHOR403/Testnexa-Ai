import { test, expect } from '@playwright/test';
import { FRONTEND_URL, injectAuthSession, USER_A } from '../helpers/auth';

test.describe('Strict Black-and-White Theme Verification', () => {
  test('[TC-SHELL-012] No non-grayscale colors (green/blue/amber/red/yellow/cyan/purple) in rendered UI', async ({ page }) => {
    await injectAuthSession(page, USER_A);
    const routes = [
      '/',
      '/login',
      '/help',
      '/app/workspace',
      '/app/test-suites',
      `/app/test-suites/${USER_A.suiteId}`,
      '/app/test-cases',
      '/app/intelligence',
      '/app/risks',
      '/app/traceability',
      '/app/recommendations',
      '/app/cicd',
      '/app/runs',
    ];

    const violations: Array<{ route: string; sample: string; prop: string; value: string; tag: string }> = [];

    for (const r of routes) {
      await page.goto(`${FRONTEND_URL}${r}`);
      await page.waitForLoadState('networkidle');
      const found = await page.evaluate(() => {
        const hits: Array<{ sample: string; prop: string; value: string; tag: string }> = [];
        const parseRgb = (str: string) => {
          const m = str.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/);
          if (!m) return null;
          const a = m[4] !== undefined ? parseFloat(m[4]) : 1;
          if (a === 0) return null;
          return [parseInt(m[1], 10), parseInt(m[2], 10), parseInt(m[3], 10)];
        };
        const els = document.querySelectorAll('body *');
        for (const el of els) {
          const cs = getComputedStyle(el);
          if (cs.display === 'none' || cs.visibility === 'hidden' || cs.opacity === '0') continue;
          for (const prop of ['color', 'backgroundColor', 'borderTopColor', 'outlineColor', 'fill', 'stroke'] as const) {
            const val = cs[prop];
            if (!val || val === 'none' || val === 'transparent') continue;
            const rgb = parseRgb(val);
            if (!rgb) continue;
            const spread = Math.max(...rgb) - Math.min(...rgb);
            if (spread > 15) {
              hits.push({
                sample: (el.textContent || '').trim().slice(0, 30),
                prop,
                value: val,
                tag: `${el.tagName}.${(el.className || '').toString().slice(0, 40)}`,
              });
              if (hits.length >= 10) return hits;
            }
          }
        }
        return hits;
      });
      for (const h of found) {
        violations.push({ route: r, ...h });
      }
    }

    expect(
      violations,
      `Found ${violations.length} non-monochrome rendered color violations:\n${violations.slice(0, 15).map((v) => `${v.route} | ${v.tag} | ${v.prop}=${v.value}`).join('\n')}`
    ).toHaveLength(0);
  });
});
