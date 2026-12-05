import { test, expect } from '@playwright/test';
import { API_BASE } from '../helpers/auth';

test.describe('Rate Limiting Enforcement (Runs Last)', () => {
  test('[TC-AUTH-005][TC-SEC-013] Login rate limiter enforces 429 on rapid failures', async ({ request }) => {
    let hit429 = false;
    let retryAfter: string | undefined;
    for (let i = 0; i < 15; i++) {
      const r = await request.post(`${API_BASE}/auth/login`, {
        data: { email: `ratelimit_${Date.now()}@example.com`, password: 'WrongPassword!1' },
      });
      if (r.status() === 429) {
        hit429 = true;
        retryAfter = r.headers()['retry-after'];
        break;
      }
    }
    expect(hit429, 'Login endpoint did not return 429 after 15 rapid attempts').toBe(true);
    expect(Number(retryAfter)).toBeGreaterThan(0);
  });
});
