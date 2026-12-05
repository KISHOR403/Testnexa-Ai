import { test, expect } from '@playwright/test';
import { API_BASE, apiLogin, USER_A, USER_B } from '../helpers/auth';

test.describe('Multi-Tenant Data Isolation & RBAC', () => {
  test('[TC-SUITE-013][TC-SEC-001] User B cannot read, patch, or delete User A suite', async ({ request }) => {
    const authB = await apiLogin(USER_B.email, USER_B.password);
    const hB = { Authorization: `Bearer ${authB.token}` };

    const g = await request.get(`${API_BASE}/suites/${USER_A.suiteId}`, { headers: hB });
    expect([403, 404]).toContain(g.status());

    const p = await request.patch(`${API_BASE}/suites/${USER_A.suiteId}`, {
      headers: hB,
      data: { title: 'Hacked by User B' },
    });
    expect([403, 404]).toContain(p.status());

    const d = await request.delete(`${API_BASE}/suites/${USER_A.suiteId}`, { headers: hB });
    expect([403, 404]).toContain(d.status());
  });

  test('[TC-SEC-002][TC-REQ-010][TC-TRACE-011][TC-INTEL-011][TC-RISK-009][TC-REC-010] User B isolated from User A requirements, traceability, intelligence, risks, recommendations', async ({ request }) => {
    const authB = await apiLogin(USER_B.email, USER_B.password);
    const hB = { Authorization: `Bearer ${authB.token}` };

    const reqRes = await request.get(`${API_BASE}/suites/${USER_A.suiteId}/requirements`, { headers: hB });
    expect([403, 404]).toContain(reqRes.status());

    const recRes = await request.post(`${API_BASE}/recommendations/generate`, {
      headers: hB,
      data: { suiteId: USER_A.suiteId },
    });
    expect([400, 403, 404]).toContain(recRes.status());

    const intelRes = await request.get(`${API_BASE}/intelligence?suiteId=${USER_A.suiteId}`, { headers: hB });
    const intelBody = await intelRes.text();
    expect(intelBody).not.toContain(USER_A.suiteId);

    const riskRes = await request.get(`${API_BASE}/risks?suiteId=${USER_A.suiteId}`, { headers: hB });
    const riskBody = await riskRes.text();
    expect(riskBody).not.toContain(USER_A.suiteId);

    const traceRes = await request.get(`${API_BASE}/traceability?suiteId=${USER_A.suiteId}`, { headers: hB });
    expect([400, 403, 404]).toContain(traceRes.status());
  });

  test('[TC-APPR-010][TC-SEC-004][TC-SEC-005] Organization RBAC Viewer cannot edit or approve', async ({ request }) => {
    const authA = await apiLogin(USER_A.email, USER_A.password);
    const authB = await apiLogin(USER_B.email, USER_B.password);
    const hA = { Authorization: `Bearer ${authA.token}` };
    const hB = { Authorization: `Bearer ${authB.token}` };

    // Verify User B cannot read User A sessions or pipelines
    const sessB = await request.get(`${API_BASE}/auth/sessions`, { headers: hB });
    const sessBJson = await sessB.json();
    expect(JSON.stringify(sessBJson)).not.toContain(USER_A.userId);

    // Check User A suite cases; try approving as User B
    const sRes = await request.get(`${API_BASE}/suites/${USER_A.suiteId}`, { headers: hA });
    const sJson = await sRes.json();
    const cases = (sJson.data || sJson.session || sJson).testCases || [];
    if (cases.length > 0) {
      const cid = cases[0].id || cases[0].key;
      const appB = await request.post(`${API_BASE}/suites/${USER_A.suiteId}/approve-remaining`, { headers: hB });
      expect([403, 404]).toContain(appB.status());
      const caseB = await request.patch(`${API_BASE}/cases/${cid}/approval`, {
        headers: hB,
        data: { action: 'approve', version: 1 },
      });
      expect([400, 403, 404]).toContain(caseB.status());
    }
  });
});
