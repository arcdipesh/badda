// Pictures for the Play Store page: `pnpm build && pnpm preview`, then node scripts/store.mjs
import { mkdirSync, readFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const OUT = 'apps/android/store', SITE = 'http://localhost:4173';
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
const page = await browser.newPage({ viewport: { width: 400, height: 711 }, deviceScaleFactor: 2.7, isMobile: true, hasTouch: true, locale: 'en-GB' });
const shot = async (name) => {
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${OUT}/${name}.png` });
};
const ask = async (text) => {
  await page.goto(SITE);
  await page.getByRole('textbox', { name: 'Ask Badda' }).fill(text);
  await page.keyboard.press('Enter');
};
await page.goto(SITE);
await shot('1-home');
await page.goto(`${SITE}/#/t/typing`);
await page.getByRole('textbox').fill('mero ghar kathmandu ma chha. bholi bhetaula hai sathi!');
await shot('2-nepali-typing');
await page.goto('about:blank');
await page.goto(`${SITE}/#/t/dates`);
await shot('3-calendar');
await ask('2 ropani 8 aana lai sq ft');
await shot('4-land');
await ask('x^2 - 5x + 6 = 0 solve gara');
await page.locator('.formula').first().scrollIntoViewIfNeeded().catch(() => {});
await shot('5-algebra');
await page.goto(`${SITE}/#/t/bagh-chal`);
await shot('6-bagh-chal');

// The wide banner at the top of the page.
await page.setViewportSize({ width: 1024, height: 500 });
const banner = await browser.newPage({ viewport: { width: 1024, height: 500 } });
await banner.setContent(`<style>body { margin: 0; height: 500px; background: #dfe8f6; display: flex; align-items: center; justify-content: center; gap: 40px } .word svg { width: 440px } .face svg { width: 420px; height: auto }</style>
  <div class="word">${readFileSync('brand/logo/wordmark-on-white.svg', 'utf8')}</div><div class="face">${readFileSync('brand/mascot/ready.svg', 'utf8')}</div>`);
await banner.screenshot({ path: `${OUT}/banner.png` });
await browser.close();
