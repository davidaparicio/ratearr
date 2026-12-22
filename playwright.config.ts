import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'e2e',
  // Live services: allow for a slow answer, and retry one-off failures in CI.
  timeout: 90_000,
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  forbidOnly: !!process.env.CI,
  reporter: 'list',
  // Traces, videos and screenshots could record the API keys.
  use: { trace: 'off', video: 'off', screenshot: 'off' },
});
