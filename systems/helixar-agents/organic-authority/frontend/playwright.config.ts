import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: './e2e',
  timeout: 30_000,
  fullyParallel: false,
  retries: 0,
  reporter: [['list'], ['html', { outputFolder: '../playwright-report', open: 'never' }]],
  use: { baseURL: 'http://127.0.0.1:5176', trace: 'retain-on-failure', screenshot: 'only-on-failure' },
  webServer: [
    { command: 'DB=$(mktemp /tmp/organic-authority-e2e.XXXXXX) && FIXTURE_MODE_ONLY=1 OA_DB_PATH=$DB .venv/bin/uvicorn app.main:app_from_environment --factory --host 127.0.0.1 --port 8013', cwd: '../backend', url: 'http://127.0.0.1:8013/api/v1/health', reuseExistingServer: false },
    { command: 'VITE_PROXY_TARGET=http://127.0.0.1:8013 npm run dev -- --host 127.0.0.1 --port 5176', cwd: '.', url: 'http://127.0.0.1:5176', reuseExistingServer: false },
  ],
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
})
