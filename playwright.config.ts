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

export default defineConfig({
  testDir: 'e2e',
  forbidOnly: !!process.env.CI,
  reporter: 'list',
  use: { baseURL: 'http://localhost:4173', screenshot: 'only-on-failure' },
  // ALL_BROWSERS=1 adds the Safari and Firefox engines; CI always does.
  projects: process.env.CI || process.env.ALL_BROWSERS ? [...local, ...everywhere] : local,
  webServer: { command: 'pnpm build && pnpm preview', env: { BADDA_API: '1' }, url: 'http://localhost:4173', reuseExistingServer: !process.env.CI },
});
