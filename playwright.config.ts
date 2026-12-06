import os from 'node:os';
import path from 'node:path';
import { defineConfig } from '@playwright/test';

const e2ePort = Number(process.env.E2E_PORT || 5055);
const e2eDbPath = path.join(os.tmpdir(), `fifapicker-e2e-${process.pid}.db`);

export default defineConfig({
  testDir: './e2e',
  timeout: 45_000,
  expect: {
    timeout: 10_000
  },
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: 'list',
  use: {
    baseURL: `http://127.0.0.1:${e2ePort}`,
    headless: true,
    trace: 'on-first-retry'
  },
  webServer: {
    command: 'node server/server.js',
    url: `http://127.0.0.1:${e2ePort}/api/health`,
    reuseExistingServer: false,
    timeout: 30_000,
    env: {
      PORT: String(e2ePort),
      NODE_ENV: 'production',
      ALLOWED_ORIGIN: `http://127.0.0.1:${e2ePort}`,
      BOT_DELAY_MS: '20',
      DB_PATH: e2eDbPath
    }
  }
});
