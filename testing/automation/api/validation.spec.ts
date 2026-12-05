import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { API_BASE, apiLogin, USER_A } from '../helpers/auth';

test.describe('Input Validation, Character Limit & Idempotency', () => {
  test('[TC-WS-003] 3000-character requirement limit parity between frontend (3000) and backend', async ({ request }) => {
    const auth = await apiLogin(USER_A.email, USER_A.password);
    const req3000 = fs.readFileSync(path.resolve('../test-data/req-3000.txt'), 'utf-8');
    expect(req3000.length).toBe(3000);

    const res = await request.post(`${API_BASE}/generate/analyze`, {
      headers: { Authorization: `Bearer ${auth.token}` },
      data: { requirement: req3000, appType: 'web', detailLevel: 'medium' },
    });
    // Product spec requires 3000 char limit; if backend caps at 2000 this catches the mismatch
    expect(res.status(), `Backend rejected 3000-char requirement with ${res.status()}: ${await res.text()}`).toBe(200);
  });

  test('[TC-WS-012] Generate endpoint respects Idempotency-Key without creating duplicate suites', async ({ request }) => {
    const auth = await apiLogin(USER_A.email, USER_A.password);
    const headers = {
      Authorization: `Bearer ${auth.token}`,
      'Idempotency-Key': `qa-idem-${Date.now()}`,
    };
    const payload = {
      requirement: 'Idempotency Test Suite: Users submit a payment request twice with identical Idempotency-Key and receive one order.',
      appType: 'web',
      detailLevel: 'basic',
      testFocus: 'mixed',
    };
    const [r1, r2] = await Promise.all([
      request.post(`${API_BASE}/generate`, { headers, data: payload }),
      request.post(`${API_BASE}/generate`, { headers, data: payload }),
    ]);
    expect(r1.status()).toBe(200);
    expect(r2.status()).toBe(200);
    const d1 = await r1.json();
    const d2 = await r2.json();
    expect(d1.sessionId || d1.testSuiteId).toBe(d2.sessionId || d2.testSuiteId);
  });

  test('[TC-SEC-014] Malformed JSON returns 400 without stack trace leakage', async ({ request }) => {
    const res = await request.post(`${API_BASE}/auth/login`, {
      headers: { 'Content-Type': 'application/json' },
      data: '{invalid_json',
    });
    expect(res.status()).toBe(400);
    const txt = await res.text();
    expect(txt).not.toMatch(/at\s+\w+\s+\(/);
  });
});
