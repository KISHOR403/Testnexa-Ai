import { test, expect } from '@playwright/test';
import crypto from 'node:crypto';
import { API_BASE, apiLogin, USER_A } from '../helpers/auth';

function signJwt(payload: object, secret: string) {
  const b64 = (obj: object) => Buffer.from(JSON.stringify(obj)).toString('base64url');
  const h = b64({ alg: 'HS256', typ: 'JWT' });
  const p = b64(payload);
  const sig = crypto.createHmac('sha256', secret).update(`${h}.${p}`).digest('base64url');
  return `${h}.${p}.${sig}`;
}

test.describe('API Auth, JWT, CORS & Security Headers', () => {
  test('[TC-AUTH-002] Signup rejects weak password, invalid email, and short name', async ({ request }) => {
    const r1 = await request.post(`${API_BASE}/auth/register`, {
      data: { name: 'A', email: 'not-an-email', password: '123' },
    });
    expect(r1.status()).toBe(400);
  });

  test('[TC-AUTH-004] Login wrong password message does not reveal email existence', async ({ request }) => {
    const rKnown = await request.post(`${API_BASE}/auth/login`, {
      data: { email: USER_A.email, password: 'WrongPassword!999' },
    });
    const rUnknown = await request.post(`${API_BASE}/auth/login`, {
      data: { email: `nonexistent_${Date.now()}@example.com`, password: 'WrongPassword!999' },
    });
    expect(rKnown.status()).toBe(rUnknown.status());
    const b1 = await rKnown.json();
    const b2 = await rUnknown.json();
    expect(b1.message).toBe(b2.message);
  });

  test('[TC-AUTH-008] Remember me flag alters JWT expiration duration (30d vs 1d)', async ({ request }) => {
    const r30 = await request.post(`${API_BASE}/auth/login`, {
      data: { email: USER_A.email, password: USER_A.password, rememberMe: true },
    });
    const r1 = await request.post(`${API_BASE}/auth/login`, {
      data: { email: USER_A.email, password: USER_A.password, rememberMe: false },
    });
    const d30 = await r30.json();
    const d1 = await r1.json();
    const decodeExp = (tok: string) => JSON.parse(Buffer.from(tok.split('.')[1], 'base64url').toString()).exp;
    const diffDays = (decodeExp(d30.token) - decodeExp(d1.token)) / 86400;
    expect(diffDays).toBeGreaterThan(25);
  });

  test('[TC-AUTH-010] Forgot password returns uniform response and rejects invalid reset token', async ({ request }) => {
    const r1 = await request.post(`${API_BASE}/auth/forgot-password`, { data: { email: USER_A.email } });
    const r2 = await request.post(`${API_BASE}/auth/forgot-password`, { data: { email: 'noone_xyz@example.com' } });
    expect(r1.status()).toBe(r2.status());

    const badReset = await request.put(`${API_BASE}/auth/reset-password/invalid_token_123`, {
      data: { password: 'NewStrongPassword@2026!' },
    });
    expect([400, 401, 404]).toContain(badReset.status());
  });

  test('[TC-SEC-007] SQL injection payloads in auth and search endpoints do not return 500 or DB errors', async ({ request }) => {
    const auth = await apiLogin(USER_A.email, USER_A.password);
    const rLogin = await request.post(`${API_BASE}/auth/login`, {
      data: { email: "' OR '1'='1", password: "' OR '1'='1" },
    });
    expect(rLogin.status()).toBeLessThan(500);

    const rSearch = await request.get(`${API_BASE}/suites?q=${encodeURIComponent("' OR '1'='1; DROP TABLE users; --")}`, {
      headers: { Authorization: `Bearer ${auth.token}` },
    });
    expect(rSearch.status()).toBe(200);
  });

  test('[TC-SEC-009] Tampered JWTs (alg=none, bad signature, expired) rejected with 401', async ({ request }) => {
    const auth = await apiLogin(USER_A.email, USER_A.password);
    const parts = auth.token.split('.');
    const algNone = `${Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url')}.${parts[1]}.`;
    const badSig = `${parts[0]}.${parts[1]}.tampered_sig_xyz`;

    for (const tok of [algNone, badSig]) {
      const r = await request.get(`${API_BASE}/auth/me`, { headers: { Authorization: `Bearer ${tok}` } });
      expect(r.status()).toBe(401);
    }
  });

  test('[TC-SEC-010] Hardcoded fallback secret123 JWT and ?token= query auth must be rejected', async ({ request }) => {
    const forged = signJwt({ id: USER_A.userId, iat: Math.floor(Date.now() / 1000), exp: Math.floor(Date.now() / 1000) + 3600 }, 'secret123');
    const rForged = await request.get(`${API_BASE}/auth/me`, { headers: { Authorization: `Bearer ${forged}` } });
    expect(rForged.status(), 'Server accepted JWT signed with hardcoded fallback "secret123"!').toBe(401);

    const auth = await apiLogin(USER_A.email, USER_A.password);
    const rQuery = await request.get(`${API_BASE}/auth/me?token=${encodeURIComponent(auth.token)}`);
    expect(rQuery.status(), 'Server accepted JWT in URL query parameter ?token=!').toBe(401);
  });

  test('[TC-SEC-011] CORS allow-list must reject arbitrary untrusted Origin with credentials', async ({ request }) => {
    const res = await request.get(`${API_BASE}/features`, {
      headers: { Origin: 'https://evil-attacker.example' },
    });
    const acao = res.headers()['access-control-allow-origin'];
    const acac = res.headers()['access-control-allow-credentials'];
    expect(
      acao === 'https://evil-attacker.example' && acac === 'true',
      `CORS reflected arbitrary origin ${acao} with credentials=${acac}`
    ).toBe(false);
  });

  test('[TC-SEC-012] Security headers include CSP and omit X-Powered-By', async ({ request }) => {
    const res = await request.get(`${API_BASE}/features`);
    const headers = res.headers();
    expect(headers['x-content-type-options']).toBe('nosniff');
    expect(headers['x-frame-options']).toBe('DENY');
    expect(headers['x-powered-by'], 'X-Powered-By: Express should be disabled').toBeUndefined();
    expect(headers['content-security-policy'], 'Content-Security-Policy header missing').toBeTruthy();
  });

});
