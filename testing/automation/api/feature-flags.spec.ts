import { test, expect } from '@playwright/test';
import { API_BASE, apiLogin, USER_A } from '../helpers/auth';

test.describe('Execution Feature Flag 501 Enforcement', () => {
  test('[TC-RUNS-008] GET /api/v1/features reports testRuns.enabled === false', async ({ request }) => {
    const res = await request.get(`${API_BASE}/features`);
    expect(res.status()).toBe(200);
    const json = await res.json();
    expect(json.features?.testRuns?.enabled).toBe(false);
  });

  test('[TC-RUNS-007][TC-RUNS-011] Run endpoints return HTTP 501 FEATURE_DISABLED when flag is off', async ({ request }) => {
    const auth = await apiLogin(USER_A.email, USER_A.password);
    const headers = { Authorization: `Bearer ${auth.token}` };

    const postRun = await request.post(`${API_BASE}/runs`, {
      headers,
      data: { suiteId: USER_A.suiteId, executionType: 'manual' },
    });
    expect(postRun.status()).toBe(501);
    const body = await postRun.json();
    expect(body.code).toBe('FEATURE_DISABLED');

    const listRuns = await request.get(`${API_BASE}/runs`, { headers });
    expect(listRuns.status()).toBe(501);

    const unauthRun = await request.post(`${API_BASE}/runs`, {
      data: { suiteId: USER_A.suiteId },
    });
    expect([401, 501]).toContain(unauthRun.status());
  });
});
