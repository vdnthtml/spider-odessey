import { defineConfig, devices } from '@playwright/test'

const sandboxChromium = (globalThis as typeof globalThis & { process: { env: Record<string, string | undefined> } }).process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  retries: 0,
  reporter: 'list',
  use: {
    baseURL: 'http://localhost',
    trace: 'retain-on-failure',
    launchOptions: sandboxChromium ? {
      executablePath: sandboxChromium,
      args: ['--single-process', '--disable-crash-reporter'],
    } : undefined,
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
})
