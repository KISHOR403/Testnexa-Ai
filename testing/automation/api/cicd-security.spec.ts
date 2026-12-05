import { test, expect } from '@playwright/test';
import { API_BASE } from '../helpers/auth';

test.describe('CI/CD Webhook Signature & Validation', () => {
  test('[TC-CICD-005] GitHub webhook rejects missing or invalid HMAC signature', async ({ request }) => {
    const rNoSig = await request.post(`${API_BASE}/webhooks/github`, {
      data: { action: 'completed', installation: { id: 12345 } },
    });
    expect([400, 401, 403]).toContain(rNoSig.status());

    const rBadSig = await request.post(`${API_BASE}/webhooks/github`, {
      headers: {
        'X-Hub-Signature-256': 'sha256=deadbeefdeadbeefdeadbeefdeadbeefdeadbeefdeadbeefdeadbeefdeadbeef',
        'X-GitHub-Event': 'workflow_run',
      },
      data: { action: 'completed' },
    });
    expect([401, 403]).toContain(rBadSig.status());
  });
});
