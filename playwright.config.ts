import { defineConfig } from '@playwright/test';

/**
 * End-to-end tests load the built unpacked extension into a persistent Chromium
 * context. Fixtures are served over HTTP because content scripts only run on
 * http/https pages (never file://).
 *
 * Run `pnpm build` before `pnpm test:e2e`.
 */
export default defineConfig({
  testDir: './tests/e2e',
  timeout: 30_000,
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: 'http://localhost:5199',
    trace: 'on-first-retry',
  },
  webServer: {
    command: 'node tests/e2e/server.mjs',
    url: 'http://localhost:5199/native.html',
    reuseExistingServer: !process.env.CI,
    timeout: 10_000,
  },
});
