import { expect, test, type Page } from '@playwright/test';

/** Holds the app back, to look at what is there before it. */
async function early(page: Page, address: string) {
  let go = () => {};
  const gate = new Promise<void>((r) => (go = r));
  await page.route(/assets\/index-.*\.js/, async (route) => { await gate; await route.continue(); });
  await page.goto(address, { waitUntil: 'commit' });
  await expect(page.locator('.start')).toHaveCount(1);
  return go;
}
const places = (page: Page) => page.evaluate(() => ['.hello .mascot', '.hello h1', '.hello form'].map((q) => { const r = document.querySelector(q)!.getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map(Math.round); }));

test.use({ serviceWorkers: 'block' });
for (const lang of ['en', 'ne']) {
  test(`the first screen is there before the app, and nothing jumps (${lang})`, async ({ page }) => {
    await page.addInitScript((l) => localStorage.setItem('badda.lang', l), lang);
    const go = await early(page, '/');
    await expect(page.locator('.start h1')).toBeVisible();
    // `document.fonts.ready` waits for the whole page in some browsers, and the page is held back here. `check` can say yes too early.
    await page.evaluate((text) => Promise.all(['700 30px "Baloo 2 Variable"', '400 16px Mukta', '600 16px Mukta'].map((font) => document.fonts.load(font, text))).then(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))), lang === 'ne' ? 'नमस्ते' : 'Namaste');
    const before = await places(page);
    go();
    await expect(page.locator('.box input')).toBeVisible();
    await expect(page.locator('.start')).toHaveCount(0);
    // Up to half a line, for a font that comes a moment later than the others. Says what moved, and from where to where.
    await expect.poll(async () => (await places(page)).flatMap((r, i) => (r.some((v, j) => Math.abs(v - before[i]![j]!) > 10) ? [`${['mascot', 'greeting', 'box'][i]}: ${before[i]} to ${r}`] : []))).toEqual([]);
  });
}

test('a saved dark look and another page are known before the app', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('badda.theme', 'dark'));
  const go = await early(page, '/#/settings');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.locator('.start h1')).toBeHidden();
  go();
  await expect(page.getByRole('heading', { name: 'Settings', level: 1 })).toBeVisible();
});
