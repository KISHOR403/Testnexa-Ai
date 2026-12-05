import { test, expect } from '@playwright/test';
import { FRONTEND_URL, injectAuthSession, USER_A } from '../helpers/auth';

const VIEWPORTS = [
  { name: '320x568', width: 320, height: 568 },
  { name: '360x740', width: 360, height: 740 },
  { name: '390x844', width: 390, height: 844 },
  { name: '430x932', width: 430, height: 932 },
  { name: '768x1024', width: 768, height: 1024 },
  { name: '820x1180', width: 820, height: 1180 },
  { name: '844x390-land', width: 844, height: 390 },
  { name: '1024x768', width: 1024, height: 768 },
  { name: '1280x720', width: 1280, height: 720 },
  { name: '1440x900', width: 1440, height: 900 },
  { name: '1920x1080', width: 1920, height: 1080 },
  { name: '2560x1440', width: 2560, height: 1440 },
];

const KEY_ROUTES = [
  { slug: 'home', path: '/', auth: false },
  { slug: 'login', path: '/login', auth: false },
  { slug: 'help', path: '/help', auth: false },
  { slug: 'workspace', path: '/app/workspace', auth: true },
  { slug: 'test-suites', path: '/app/test-suites', auth: true },
  { slug: 'test-cases', path: '/app/test-cases', auth: true },
  { slug: 'traceability', path: '/app/traceability', auth: true },
  { slug: 'intelligence', path: '/app/intelligence', auth: true },
];

test.describe('Responsive Matrix across 12 Viewports', () => {
  test('[TC-RESP-001..006][TC-RESP-008][TC-RESP-009][TC-SHELL-014] Zero horizontal overflow, readable font size, and screenshots across viewports', async ({ page }) => {
    test.setTimeout(180_000);
    await injectAuthSession(page, USER_A);

    const overflowFailures: string[] = [];
    const smallFonts: string[] = [];
    const smallTouchTargets: string[] = [];

    for (const vp of VIEWPORTS) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      for (const route of KEY_ROUTES) {
        if (!route.auth && route.slug === 'login') {
          // Skip login redirect check under authenticated context; tested separately in auth.spec
          continue;
        }
        await page.goto(`${FRONTEND_URL}${route.path}`, { waitUntil: 'domcontentloaded' });
        await page.waitForTimeout(500);

        if (['320x568', '390x844', '768x1024', '1280x720', '1440x900', '2560x1440'].includes(vp.name)) {
          await page.screenshot({
            path: `../results/screenshots/resp-${route.slug}-${vp.name}.png`,
            fullPage: false,
          });
        }

        const metrics = await page.evaluate(() => {
          const docOverflow = document.documentElement.scrollWidth - window.innerWidth;
          let minFont = 99;
          let minFontSample = '';
          document.querySelectorAll('main p, main button, main a, main label, main td, main th').forEach((el) => {
            const cs = getComputedStyle(el);
            if (cs.display === 'none' || cs.visibility === 'hidden' || !(el.textContent || '').trim()) return;
            const fs = parseFloat(cs.fontSize);
            if (fs > 0 && fs < minFont) {
              minFont = fs;
              minFontSample = (el.textContent || '').trim().slice(0, 30);
            }
          });
          const tinyButtons: string[] = [];
          if (window.innerWidth <= 430) {
            document.querySelectorAll('header button, main button:not([class*="chip"])').forEach((b) => {
              const r = b.getBoundingClientRect();
              if (r.width > 0 && r.height > 0 && (r.width < 32 || r.height < 32)) {
                tinyButtons.push(`${(b.textContent || b.getAttribute('aria-label') || 'btn').trim().slice(0, 20)}(${Math.round(r.width)}x${Math.round(r.height)})`);
              }
            });
          }
          return { docOverflow, minFont, minFontSample, tinyButtons: tinyButtons.slice(0, 5) };
        });

        if (metrics.docOverflow > 2) {
          overflowFailures.push(`${route.path} @ ${vp.name}: overflow=${metrics.docOverflow}px`);
        }
        if (metrics.minFont < 11) {
          smallFonts.push(`${route.path} @ ${vp.name}: minFont=${metrics.minFont}px (${metrics.minFontSample})`);
        }
        if (metrics.tinyButtons.length > 0) {
          smallTouchTargets.push(`${route.path} @ ${vp.name}: ${metrics.tinyButtons.join(', ')}`);
        }
      }
    }

    expect(overflowFailures, `Horizontal overflow detected:\n${overflowFailures.join('\n')}`).toHaveLength(0);
    expect(smallFonts, `Sub-11px text detected:\n${smallFonts.join('\n')}`).toHaveLength(0);
    expect(smallTouchTargets, `Small touch targets (<32px) on mobile:\n${smallTouchTargets.join('\n')}`).toHaveLength(0);
  });
});
