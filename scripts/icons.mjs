// Redraws the app icons from brand/logo: node scripts/icons.mjs (needs Playwright's Chromium).
import { copyFileSync, readFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
const page = await browser.newPage();
const draw = async (file, size, art) => {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<style>body { margin: 0; background: #fff } svg { display: block; width: 100vw; height: 100vh }</style>${readFileSync(`brand/logo/${art}.svg`, 'utf8')}`);
  await page.screenshot({ path: `apps/web/public/${file}` });
};
await draw('icon-192.png', 192, 'app-icon');
await draw('icon-512.png', 512, 'app-icon');
await draw('icon-maskable-512.png', 512, 'app-icon-android');
await draw('apple-touch-icon.png', 180, 'app-icon');
await browser.close();
copyFileSync('brand/logo/small-mark.svg', 'apps/web/public/favicon.svg');
