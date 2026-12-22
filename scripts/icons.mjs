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

// The Android app. Launchers cut the icon to their own shape, so the face sits well inside.
const res = 'apps/android/app/src/main/res';
const place = async (file, size, inner, art) => {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<style>body { margin: 0; height: 100vh; display: grid; place-items: center } svg { display: block; width: ${inner}px; height: ${inner}px }</style>${readFileSync(art, 'utf8')}`);
  await page.screenshot({ path: `${res}/${file}`, omitBackground: true });
};
await place('drawable-nodpi/icon_face.png', 432, 330, 'brand/logo/app-icon-android.svg');
await place('mipmap-xxxhdpi/ic_launcher.png', 192, 192, 'brand/logo/app-icon.svg');
await place('drawable-nodpi/splash.png', 640, 560, 'brand/mascot/ready.svg');
await browser.close();
copyFileSync('brand/logo/small-mark.svg', 'apps/web/public/favicon.svg');
