import { test, expect } from '@playwright/test';
import { API_BASE, apiLogin, USER_A, USER_B } from '../helpers/auth';

test.describe('Privacy: Export Scope, Account Deletion & Deleted JWT Invalidation', () => {
  test('[TC-PRIV-007] Export data is strictly scoped to requesting user', async ({ request }) => {
    const authA = await apiLogin(USER_A.email, USER_A.password);
    const res = await request.get(`${API_BASE}/auth/export-data`, {
      headers: { Authorization: `Bearer ${authA.token}` },
    });
    expect(res.status()).toBe(200);
    const body = await res.text();
    expect(body).toContain(USER_A.email);
    expect(body).not.toContain(USER_B.email);
    expect(body).not.toContain(USER_B.suiteId);
  });

  test('[TC-SET-013][TC-PRIV-008][TC-PRIV-009] Delete account removes data and immediately rejects old JWT', async ({ request }) => {
    const email = `ephemeral.del.${Date.now()}@example.com`;
    const reg = await request.post(`${API_BASE}/auth/register`, {
      data: { name: 'Ephemeral Delete Test', email, password: 'TestNexa@QA2026!' },
    });
    expect(reg.status()).toBe(201);
    const regJson = await reg.json();
    const tok = regJson.token;
    expect(tok).toBeTruthy();

    const del = await request.delete(`${API_BASE}/auth/account`, {
      headers: { Authorization: `Bearer ${tok}` },
      data: { password: 'TestNexa@QA2026!', confirmationText: 'DELETE', reason: 'QA automated test cleanup' },
    });
    expect([200, 204]).toContain(del.status());

    // Old JWT of deleted user MUST be rejected with 401 (no fallback synthetic user)
    const meAfter = await request.get(`${API_BASE}/auth/me`, {
      headers: { Authorization: `Bearer ${tok}` },
    });
    expect(meAfter.status(), 'Deleted user JWT still accepted by /auth/me!').toBe(401);
  });
});
