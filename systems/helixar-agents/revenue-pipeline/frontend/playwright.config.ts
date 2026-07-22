import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  use: { baseURL: 'http://127.0.0.1:5184', trace: 'retain-on-failure' },
  webServer: [
    {
      command: '../backend/.venv/bin/uvicorn app.main:app --host 127.0.0.1 --port 8014',
      cwd: '../backend',
      url: 'http://127.0.0.1:8014/health',
      reuseExistingServer: true,
    },
    {
      command: 'VITE_API_URL=http://127.0.0.1:8014 npm run dev -- --port 5184',
      url: 'http://127.0.0.1:5184',
      reuseExistingServer: true,
    },
  ],
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    {
      name: 'mobile',
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 390, height: 844 },
        isMobile: true,
        hasTouch: true,
      },
    },
  ],
});
