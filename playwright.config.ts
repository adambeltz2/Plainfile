import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 20_000,
  fullyParallel: true,
  // A browser-storage hiccup (such as "requested file could not be read") has failed an unrelated test once and left a release unpublished. On CI a failing test is run again; a test that fails every time still fails the build.
  retries: process.env.CI ? 2 : 0,
  reporter: 'list',
  use: {
    baseURL: 'http://127.0.0.1:4173',
    trace: 'off',
  },
  webServer: {
    command: 'npm run build && npm run serve',
    // The OneDrive card only shows when the build has an app ID; the browser tests use a made-up one against a fake Microsoft. Test hooks (the Mermaid stand-in) are compiled in only for these builds.
    env: { ONEDRIVE_CLIENT_ID: 'ci-test-client', TENDFILE_TEST_HOOKS: '1' },
    url: 'http://127.0.0.1:4173',
    reuseExistingServer: true,
    timeout: 60_000,
  },
});
