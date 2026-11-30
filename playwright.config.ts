import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 20_000,
  fullyParallel: true,
  // A browser-storage hiccup (such as "requested file could not be read") has failed an unrelated test once and left a release unpublished. On CI a failing test is run again; a test that fails every time still fails the build.
  retries: process.env.CI ? 2 : 0,
  // On the two-core CI machines the default would be one test at a time; two keeps the browser busy.
  workers: process.env.CI ? 2 : undefined,
  reporter: 'list',
  use: {
    baseURL: 'http://127.0.0.1:4173',
    trace: 'off',
  },
  webServer: {
    command: 'npm run build && npm run serve',
    // The OneDrive card only shows when the build has an app ID; the browser tests use a made-up one against a fake Microsoft.
    env: { ONEDRIVE_CLIENT_ID: 'ci-test-client' },
    url: 'http://127.0.0.1:4173',
    reuseExistingServer: true,
    timeout: 60_000,
  },
});
