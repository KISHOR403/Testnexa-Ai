import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: '.',
  timeout: 45_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [
    ['list'],
    ['json', { outputFile: '../results/playwright-report.json' }],
  ],
  use: {
    baseURL: process.env.FRONTEND_URL || 'http://localhost:5173',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'e2e',
      testDir: './playwright',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } },
    },
    {
      name: 'api',
      testDir: './api',
      use: { baseURL: process.env.API_BASE_URL || 'http://localhost:5000/api/v1' },
    },
    {
      name: 'a11y',
      testDir: './a11y',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
});
