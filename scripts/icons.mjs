// Redraws the app icons: node scripts/icons.mjs (needs Playwright's Chromium).
import { readFileSync, readdirSync } from 'node:fs';
import { chromium } from '@playwright/test';

const dir = 'apps/web/node_modules/@fontsource-variable/baloo-2/files/';
const font = readFileSync(dir + readdirSync(dir).find((f) => /devanagari-wght-normal\.woff2$/.test(f))).toString('base64');
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
const page = await browser.newPage();
// A speech bubble holding "ब", the first letter of Badda.
const draw = async (file, size, bubble) => {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<style>
    @font-face { font-family: B; font-weight: 400 800; src: url(data:font/woff2;base64,${font}) }
    body { margin: 0; background: #003893 }
    svg { display: block }
  </style><svg viewBox="0 0 100 100" width="${size}" height="${size}"><g transform="translate(50 50) scale(${bubble}) translate(-50 -50)">
    <path fill="#ffffff" d="M18 24 24 8 44 20H76a16 16 0 0 1 16 16V74A16 16 0 0 1 76 90H24A16 16 0 0 1 8 74V36a16 16 0 0 1 10-12z"/>
    <text x="50" y="76" text-anchor="middle" font-family="B" font-weight="800" font-size="64" fill="#dc143c">ब</text></g></svg>`);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: `apps/web/public/${file}` });
};
await draw('icon-192.png', 192, 0.86);
await draw('icon-512.png', 512, 0.86);
await draw('icon-maskable-512.png', 512, 0.66);
await draw('apple-touch-icon.png', 180, 0.8);
await browser.close();
