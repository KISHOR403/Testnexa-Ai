import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(new URL('../automation/package.json', import.meta.url));
const lighthouse = require('lighthouse').default || require('lighthouse');
const chromeLauncher = require('chrome-launcher');
const { chromium } = require('@playwright/test');

const FRONTEND = 'http://localhost:5173';
const BACKEND = 'http://localhost:5000/api/v1';
const OUT_DIR = path.resolve('testing/results/lighthouse');
fs.mkdirSync(OUT_DIR, { recursive: true });

const PAGES = [
  { name: 'home', url: `${FRONTEND}/`, auth: false },
  { name: 'login', url: `${FRONTEND}/login`, auth: false },
  { name: 'help', url: `${FRONTEND}/help`, auth: false },
  { name: 'help-article', url: `${FRONTEND}/help/getting-started/create-your-first-test-suite`, auth: false },
  { name: 'app-workspace', url: `${FRONTEND}/app/workspace`, auth: true },
  { name: 'app-test-suites', url: `${FRONTEND}/app/test-suites`, auth: true },
];

async function getAuthSession() {
  const res = await fetch(`${BACKEND}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: 'qa.user.a.testnexa@example.com',
      password: 'TestNexa@QA2026!',
    }),
  });
  return res.json();
}

async function main() {
  const authData = await getAuthSession();
  const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
  const chrome = await chromeLauncher.launch({
    chromePath: fs.existsSync(chromePath) ? chromePath : undefined,
    chromeFlags: ['--headless=new', '--no-sandbox', '--disable-gpu'],
  });

  // Seed localStorage once via CDP so authenticated pages do not redirect to /login
  const browser = await chromium.connectOverCDP(`http://127.0.0.1:${chrome.port}`);
  const context = browser.contexts()[0];
  const page = await context.newPage();
  await page.goto(`${FRONTEND}/login`, { waitUntil: 'domcontentloaded' });
  await page.evaluate((data) => {
    localStorage.setItem('testnexa_token', data.token);
    localStorage.setItem('testnexa_user', JSON.stringify(data.user));
    if (data.workspace) {
      localStorage.setItem('testnexa_workspace', JSON.stringify(data.workspace));
    }
    sessionStorage.setItem('testnexa_app_initialized', 'true');
  }, authData);
  await page.close();

  const rows = [];
  for (const target of PAGES) {
    for (const formFactor of ['mobile', 'desktop']) {
      const flags = {
        port: chrome.port,
        output: 'json',
        logLevel: 'error',
        disableStorageReset: true,
        formFactor,
        screenEmulation:
          formFactor === 'desktop'
            ? { mobile: false, width: 1350, height: 940, deviceScaleFactor: 1, disabled: false }
            : { mobile: true, width: 412, height: 823, deviceScaleFactor: 1.75, disabled: false },
        throttlingMethod: 'simulate',
      };
      const runnerResult = await lighthouse(target.url, flags);
      const lhr = runnerResult.lhr;
      const jsonPath = path.join(OUT_DIR, `${target.name}-${formFactor}.json`);
      fs.writeFileSync(jsonPath, JSON.stringify(lhr, null, 2), 'utf-8');

      const score = (cat) => Math.round(((lhr.categories[cat]?.score ?? 0) * 100));
      const row = {
        page: target.name,
        url: target.url,
        finalUrl: lhr.finalDisplayedUrl,
        formFactor,
        performance: score('performance'),
        accessibility: score('accessibility'),
        bestPractices: score('best-practices'),
        seo: score('seo'),
      };
      rows.push(row);
      console.log(`${row.page.padEnd(16)} | ${row.formFactor.padEnd(7)} | P:${row.performance} A:${row.accessibility} BP:${row.bestPractices} SEO:${row.seo} | final=${row.finalUrl}`);
    }
  }

  await chrome.kill();

  const md = [
    '# Lighthouse Audit Summary',
    '',
    `Run date: ${new Date().toISOString()}`,
    '',
    '| Page | Form Factor | Performance | Accessibility | Best Practices | SEO | Final Displayed URL |',
    '|---|---|---:|---:|---:|---:|---|',
    ...rows.map(
      (r) => `| \`${r.page}\` | ${r.formFactor} | ${r.performance} | ${r.accessibility} | ${r.bestPractices} | ${r.seo} | ${r.finalUrl} |`
    ),
    '',
    'Raw JSON reports stored in `testing/results/lighthouse/*.json`.',
  ].join('\n');
  fs.writeFileSync(path.join(OUT_DIR, 'summary.md'), md, 'utf-8');
  console.log('Saved summary.md');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
