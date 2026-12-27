import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  workers: process.env.CI ? 2 : 4, // With more, the slowest tests run out of time.
  timeout: process.env.CI ? 60_000 : 20_000,
  reporter: 'list',
  use: { baseURL: 'http://localhost:8799', channel: 'chrome', trace: 'retain-on-failure' },
  webServer: {
    command: 'node server/index.ts',
    url: 'http://localhost:8799/api/health',
    env: { PORT: '8799', DATABASE_PATH: 'data/e2e.db', HOST: '127.0.0.1' },
    reuseExistingServer: false,
  },
})
