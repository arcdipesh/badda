import { defineConfig, devices } from '@playwright/test';

const launchOptions = process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {};
const local = [
  { name: 'android', use: { ...devices['Pixel 7'], launchOptions } },
  { name: 'desktop', use: { ...devices['Desktop Chrome'], launchOptions } },
];
const everywhere = [
  { name: 'iphone', use: { ...devices['iPhone 14'] } },
  { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
];

/** Another port lets two copies be tested at once. */
const port = process.env.PORT ?? '4173';

export default defineConfig({
  testDir: 'e2e',
  forbidOnly: !!process.env.CI,
  reporter: 'list',
  use: { baseURL: `http://localhost:${port}`, screenshot: 'only-on-failure' },
  // ALL_BROWSERS=1 adds the Safari and Firefox engines; CI always does.
  projects: process.env.CI || process.env.ALL_BROWSERS ? [...local, ...everywhere] : local,
  webServer: { command: `pnpm build && pnpm preview --port ${port} --strictPort`, env: { BADDA_API: '1', BADDA_AI: '1' }, url: `http://localhost:${port}`, reuseExistingServer: !process.env.CI },
});
