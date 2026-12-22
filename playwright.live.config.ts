import { defineConfig, devices } from '@playwright/test';

/** Tries the site that people use, not a copy. `SITE=https://badda.org pnpm exec playwright test --config playwright.live.config.ts` */
export default defineConfig({
  testDir: 'live',
  timeout: 90_000,
  workers: 1,
  retries: 1,
  reporter: 'list',
  use: { baseURL: process.env.SITE, locale: 'en-GB', timezoneId: 'Asia/Kathmandu' },
  projects: [
    { name: 'android', use: { ...devices['Pixel 7'], launchOptions: { executablePath: process.env.CHROMIUM_PATH } } },
    { name: 'iphone', use: { ...devices['iPhone 14'] } },
  ],
});
