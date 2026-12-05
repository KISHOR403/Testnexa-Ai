import { chromium, firefox, webkit } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const FRONTEND = 'http://localhost:5173';
const API = 'http://localhost:5000/api/v1';

const USER_A = {
  email: 'qa.user.a.testnexa@example.com',
  password: 'TestNexa@QA2026!',
  suiteId: '0a104725-e84c-4a54-9cf8-231e8d096323',
};

const report = [];
const log = (section, data) => {
  report.push({ section, ...data });
  console.log(`[${section}]`, JSON.stringify(data));
};

async function main() {
  // 1. Login User A
  const loginRes = await fetch(`${API}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: USER_A.email, password: USER_A.password }),
  });
  const authA = await loginRes.json();
  const hA = { Authorization: `Bearer ${authA.token}`, 'Content-Type': 'application/json' };

  // 2. Test 3000-char requirement on /generate vs /generate/analyze
  const req3000 = fs.readFileSync(path.resolve('testing/test-data/req-3000.txt'), 'utf-8');
  const gen3000 = await fetch(`${API}/generate`, {
    method: 'POST',
    headers: hA,
    body: JSON.stringify({ requirement: req3000, appType: 'web', detailLevel: 'basic' }),
  });
  log('WS-3000-CHAR-API', { status: gen3000.status, body: await gen3000.json() });

  // 3. Test 19-char requirement on /generate (UI says min 15, API says min 20)
  const gen18 = await fetch(`${API}/generate`, {
    method: 'POST',
    headers: hA,
    body: JSON.stringify({ requirement: 'Login with email 1', appType: 'web', detailLevel: 'basic' }),
  });
  log('WS-18-CHAR-API', { status: gen18.status, body: await gen18.json() });

  // 4. Test /api/v1/status live response
  const statusRes = await fetch(`${API}/status`);
  log('STATUS-ENDPOINT', { status: statusRes.status, body: await statusRes.json() });

  // 5. Create 2nd suite under User A (if <2 suites) to test multi-suite Risks & Sorting
  const suitesRes = await fetch(`${API}/suites`, { headers: hA });
  const suitesJson = await suitesRes.json();
  const existingSuites = suitesJson.data || suitesJson.sessions || [];
  let secondSuiteId = existingSuites.find((s) => s.id !== USER_A.suiteId)?.id;
  if (!secondSuiteId) {
    const gen2 = await fetch(`${API}/generate`, {
      method: 'POST',
      headers: hA,
      body: JSON.stringify({
        requirement: 'Payment Refund Processing: Admins issue partial or full refunds with idempotency keys, audit logging, and webhook notifications.',
        appType: 'api',
        detailLevel: 'medium',
        testFocus: 'mixed',
      }),
    });
    const g2j = await gen2.json();
    secondSuiteId = g2j.sessionId || g2j.testSuiteId;
  }
  log('SECOND-SUITE', { totalSuites: existingSuites.length, secondSuiteId });

  // 6. Check Risks across both suites
  const risksRes = await fetch(`${API}/risks?suiteId=all`, { headers: hA });
  const risksJson = await risksRes.json();
  const riskItems = risksJson.data || [];
  const riskSuites = Array.from(new Set(riskItems.map((r) => r.suiteId || r.suite_id)));
  const happyInRisks = riskItems.filter((r) => /successful.*login|valid.*credentials/i.test(r.title || ''));
  log('RISKS-MULTI-SUITE', {
    totalRisks: riskItems.length,
    distinctSuitesInRisks: riskSuites.length,
    suiteIds: riskSuites,
    happyPathInRisks: happyInRisks.length,
    summary: risksJson.summary,
  });

  // 7. Check empty user (User C) on Intelligence & Risks, then Delete Account & test old JWT
  const emailC = `qa.empty.c.${Date.now()}@example.com`;
  const regC = await fetch(`${API}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'QA User Empty', email: emailC, password: 'TestNexa@QA2026!' }),
  });
  const authC = await regC.json();
  const hC = { Authorization: `Bearer ${authC.token}`, 'Content-Type': 'application/json' };
  const intelC = await (await fetch(`${API}/intelligence`, { headers: hC })).json();
  const risksC = await (await fetch(`${API}/risks`, { headers: hC })).json();
  const delC = await fetch(`${API}/auth/account`, {
    method: 'DELETE',
    headers: hC,
    body: JSON.stringify({ password: 'TestNexa@QA2026!', confirmationText: 'DELETE', reason: 'QA automated test cleanup' }),
  });
  const meAfterDel = await fetch(`${API}/auth/me`, { headers: hC });
  log('PRIV-EMPTY-AND-DELETE', {
    regStatus: regC.status,
    intelEmptyCases: intelC.data?.totalCases ?? intelC.cases,
    risksEmptyTotal: (risksC.data || []).length,
    deleteStatus: delC.status,
    meAfterDeleteStatus: meAfterDel.status,
    meAfterDeleteBody: await meAfterDel.json(),
  });

  // 8. Browser exploratory checks (Chromium)
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  await page.goto(`${FRONTEND}/login`, { waitUntil: 'domcontentloaded' });
  await page.evaluate((auth) => {
    localStorage.setItem('testnexa_token', auth.token);
    localStorage.setItem('testnexa_user', JSON.stringify(auth.user));
    if (auth.workspace) localStorage.setItem('testnexa_workspace', JSON.stringify(auth.workspace));
    sessionStorage.setItem('testnexa_app_initialized', 'true');
  }, authA);

  // 8a. Test Workspace file upload (.pdf, .docx, .exe) & Import Jira
  await page.goto(`${FRONTEND}/app/workspace`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(800);
  const fileInput = page.locator('input[type="file"]');
  await fileInput.setInputFiles(path.resolve('testing/test-data/sample-requirements.pdf'));
  await page.waitForTimeout(300);
  const pdfVal = await page.locator('textarea').first().inputValue();
  await page.locator('textarea').first().fill('');
  await fileInput.setInputFiles(path.resolve('testing/test-data/sample-requirements.docx'));
  await page.waitForTimeout(300);
  const docxVal = await page.locator('textarea').first().inputValue();
  await page.locator('textarea').first().fill('');
  await fileInput.setInputFiles(path.resolve('testing/test-data/invalid-upload.exe'));
  await page.waitForTimeout(300);
  const exeVal = await page.locator('textarea').first().inputValue();
  await page.locator('textarea').first().fill('');
  await page.locator('button:has-text("Import Jira")').click();
  const jiraVal = await page.locator('textarea').first().inputValue();
  log('WS-UPLOAD-JIRA', {
    pdfStartsWithHeader: pdfVal.startsWith('%PDF'),
    pdfSnippet: pdfVal.slice(0, 60),
    docxHasPkZip: docxVal.startsWith('PK'),
    exeAcceptedAsText: exeVal.includes('MZ-NOT-A-REAL'),
    jiraInjectedFake142: jiraVal.includes('JIRA-142'),
  });

  // 8b. Check HelpHeader while signed in (does it show Sign in instead of user avatar?)
  await page.goto(`${FRONTEND}/help`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(600);
  const helpSignInVisible = await page.locator('.help-header-auth-buttons a[href="/login"]').isVisible().catch(() => false);
  log('HELP-SIGNED-IN-HEADER', { showsSignInWhileLoggedIn: helpSignInVisible });

  // 8c. Check ComingSoon "View documentation" dead link
  await page.goto(`${FRONTEND}/app/runs`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(500);
  const csHref = await (async () => {
    const b = page.locator('button.run-button').first();
    if (await b.count()) {
      await b.click();
      await page.waitForTimeout(300);
      return await page.locator('.cs-dialog-doc-link').getAttribute('href');
    }
    return null;
  })();
  let docStatusText = '';
  if (csHref) {
    await page.goto(`${FRONTEND}${csHref}`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(400);
    docStatusText = (await page.locator('body').innerText()).slice(0, 200);
  }
  log('COMING-SOON-DOC-LINK', { href: csHref, docTextSnippet: docStatusText.replace(/\s+/g, ' ').slice(0, 120) });

  // 8d. Check Suite Detail counts (67% vs 95% tab), Execution history tab, & Approve Remaining
  await page.goto(`${FRONTEND}/app/test-suites/${USER_A.suiteId}`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1000);
  const detailMetrics = await page.evaluate(() => {
    const body = document.body.innerText;
    return {
      has67: body.includes('67%'),
      has95: body.includes('95%'),
      coverageTabText: Array.from(document.querySelectorAll('button')).find((b) => /Coverage/i.test(b.textContent || ''))?.textContent?.trim(),
    };
  });
  const execHistBtn = page.locator('button:has-text("Execution"), [role="tab"]:has-text("Execution")').first();
  if (await execHistBtn.count()) {
    await execHistBtn.click();
    await page.waitForTimeout(400);
  }
  log('SUITE-DETAIL-COUNTS', detailMetrics);

  // 8e. Check 200% zoom (effective 640x360 on 1280x720)
  await page.setViewportSize({ width: 640, height: 360 });
  for (const r of ['/login', '/app/workspace', '/app/test-suites']) {
    await page.goto(`${FRONTEND}${r}`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(400);
    const ov = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    log('ZOOM-200', { route: r, overflowPx: ov });
  }

  // 8f. Check Keyboard focus ring color on Settings close button
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${FRONTEND}/app/settings/account`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(600);
  const focusRing = await page.evaluate(() => {
    const btn = document.querySelector('[role="dialog"] button[aria-label="Close settings"], [role="dialog"] button[aria-label*="Close" i]');
    if (!btn) return null;
    btn.focus();
    const cs = getComputedStyle(btn);
    return { outlineColor: cs.outlineColor, outlineStyle: cs.outlineStyle, outlineWidth: cs.outlineWidth, boxShadow: cs.boxShadow };
  });
  log('SETTINGS-FOCUS-RING', focusRing);

  await browser.close();

  // 9. Cross-browser check: Firefox & WebKit
  for (const [bName, launcher] of [['firefox', firefox], ['webkit', webkit]]) {
    try {
      const b = await launcher.launch();
      const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
      const p = await ctx.newPage();
      const errors = [];
      p.on('pageerror', (e) => errors.push(e.message));
      await p.goto(`${FRONTEND}/login`, { waitUntil: 'domcontentloaded' });
      await p.evaluate((auth) => {
        localStorage.setItem('testnexa_token', auth.token);
        localStorage.setItem('testnexa_user', JSON.stringify(auth.user));
        sessionStorage.setItem('testnexa_app_initialized', 'true');
      }, authA);
      const overflows = {};
      for (const r of ['/', '/help', '/app/workspace', '/app/test-suites']) {
        await p.goto(`${FRONTEND}${r}`, { waitUntil: 'domcontentloaded' });
        await p.waitForTimeout(500);
        overflows[r] = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      }
      log(`CROSS-BROWSER-${bName.toUpperCase()}`, { overflows, pageErrors: errors });
      await b.close();
    } catch (e) {
      log(`CROSS-BROWSER-${bName.toUpperCase()}`, { error: e.message });
    }
  }

  fs.writeFileSync('testing/results/exploratory-deep.json', JSON.stringify(report, null, 2), 'utf-8');
  console.log('Saved testing/results/exploratory-deep.json');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
