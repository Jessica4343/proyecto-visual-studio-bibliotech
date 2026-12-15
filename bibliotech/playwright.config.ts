import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: 0,
  workers: 1,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: 'http://127.0.0.1:3100',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'desktop-chromium',
      use: { ...devices['Desktop Chrome'] },
    },
    {
      name: 'mobile-chromium',
      use: { ...devices['Pixel 7'] },
    },
  ],
  webServer: {
    command: 'npx.cmd next start -p 3100 -H 127.0.0.1',
    url: 'http://127.0.0.1:3100/login',
    reuseExistingServer: !process.env.CI,
    timeout: 120000,
    env: {
      BIBLIOTECH_DATA_FILE: 'data/bibliotech.e2e.db.json',
      BIBLIOTECH_SESSION_SECRET: 'bibliotech-e2e-test-secret-key-2026-secure',
      BIBLIOTECH_ADMIN_EMAIL: 'admin@bibliotech.edu',
      BIBLIOTECH_ADMIN_PASSWORD: 'Admin1234!',
      BIBLIOTECH_LIBRARIAN_EMAIL: 'bibliotecario@bibliotech.edu',
      BIBLIOTECH_LIBRARIAN_PASSWORD: 'Biblio1234!',
      BIBLIOTECH_DEMO_READER_PASSWORD: 'Lector1234!',
      NODE_ENV: 'production',
    },
  },
});
