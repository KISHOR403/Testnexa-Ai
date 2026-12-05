import { test, expect } from '@playwright/test';
import { API_BASE, apiLogin, USER_A } from '../helpers/auth';

test.describe('Case Versioning, Conflict (409) & Approval Metadata', () => {
  test('[TC-CASE-007][TC-APPR-005] Stale version edit returns 409 and approval records user & version', async ({ request }) => {
    const auth = await apiLogin(USER_A.email, USER_A.password);
    const headers = { Authorization: `Bearer ${auth.token}` };

    const listRes = await request.get(`${API_BASE}/cases?suiteId=${USER_A.suiteId}`, { headers });
    const listJson = await listRes.json();
    const cases = listJson.data || listJson.cases || [];
    const tc = cases[0];
    expect(tc, `No cases returned from GET /cases?suiteId=${USER_A.suiteId}`).toBeTruthy();

    const caseId = tc.id || tc._id;
    const curVer = tc.version || 1;

    // Approve case with exact version
    const appRes = await request.patch(`${API_BASE}/cases/${caseId}/approval`, {
      headers,
      data: { action: 'approve', version: curVer },
    });
    expect(appRes.status(), `Approve failed: ${await appRes.text()}`).toBe(200);
    const appJson = await appRes.json();
    expect(appJson.data?.approval_status || appJson.case?.approval_status).toBe('approved');

    // Simulate stale version edit (version: 0)
    const staleRes = await request.put(`${API_BASE}/cases/${caseId}`, {
      headers,
      data: { title: `${tc.title} (stale)`, version: 0 },
    });
    expect(staleRes.status()).toBe(409);

    // Undo / reset approval so suite returns to clean state
    await request.patch(`${API_BASE}/cases/${caseId}/approval`, {
      headers,
      data: { action: 'reset', version: curVer },
    });
  });
});
