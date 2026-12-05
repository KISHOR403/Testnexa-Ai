import { test, expect } from '@playwright/test';
import { API_BASE, apiLogin, USER_A } from '../helpers/auth';

test.describe('API Latency (p95)', () => {
  test('[TC-PERF-007] Core read endpoints respond within p95 < 1500ms locally', async ({ request }) => {
    const auth = await apiLogin(USER_A.email, USER_A.password);
    const headers = { Authorization: `Bearer ${auth.token}` };
    const endpoints = [
      '/suites',
      `/suites/${USER_A.suiteId}`,
      '/intelligence',
      '/risks',
      '/traceability',
    ];

    const summary: Record<string, number> = {};
    for (const ep of endpoints) {
      const timings: number[] = [];
      for (let i = 0; i < 5; i++) {
        const t0 = Date.now();
        const r = await request.get(`${API_BASE}${ep}`, { headers });
        timings.push(Date.now() - t0);
        expect(r.status()).toBeLessThan(500);
      }
      timings.sort((a, b) => a - b);
      const p95 = timings[Math.min(timings.length - 1, Math.ceil(timings.length * 0.95) - 1)];
      summary[ep] = p95;
      expect(p95, `${ep} p95=${p95}ms exceeded 1500ms`).toBeLessThan(1500);
    }
    console.log('API p95 latencies (ms):', summary);
  });
});
