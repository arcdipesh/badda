import { expect, test, type Page } from '@playwright/test';

const say = async (page: Page, words: string) => { const box = page.locator('.box input'); await box.fill(words); await box.press('Enter'); };
test('practice, answered in the box, and the missed ones come back', async ({ page }) => {
  const outside: string[] = [], problems: string[] = [];
  page.on('request', (r) => { if (!/^(blob|data):/.test(r.url()) && new URL(r.url()).hostname !== 'localhost') outside.push(r.url()); });
  page.on('pageerror', (e) => problems.push(e.message));
  await page.goto('/');
  await say(page, 'samvidhan ko prashna sodha');
  await expect(page.locator('.question .where')).toContainText('1 / 10');
  let missed = 0;
  for (let i = 1; i <= 10; i++) {
    await expect(page.locator('.question .where')).toContainText(`${i} / 10`);
    await say(page, 'b');
    await expect(page.locator('.why')).toContainText('Constitution of Nepal');
    // The first answer stands.
    await expect(page.locator('.options button').first()).toBeDisabled();
    missed += await page.locator('.options .wrong').count();
    await say(page, 'next');
  }
  await expect(page.locator('.question h2')).toHaveText(`${10 - missed} / 10`);
  if (missed) {
    await page.reload();
    await say(page, 'lok sewa');
    await page.getByRole('button', { name: `Ones you missed (${missed})` }).click();
    await expect(page.locator('.question .where')).toContainText(`1 / ${missed}`);
  }
  expect(outside).toEqual([]);
  expect(problems).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});
test('a whole paper takes marks off, can be changed, and ends by the clock', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-23T10:00:00Z') });
  await page.goto('/');
  await say(page, 'lok sewa mock test');
  await expect(page.locator('.question .where')).toContainText('1 / 50');
  await page.locator('.options button').nth(0).click();
  await page.locator('.options button').nth(1).click();
  await expect(page.locator('.options [aria-pressed="true"]')).toHaveCount(1);
  await expect(page.locator('.why')).toHaveCount(0);
  await page.clock.runFor(61_000);
  await expect(page.locator('.left')).toHaveText(/^43:5\d$/);
  await page.clock.fastForward('44:10');
  await expect(page.locator('.question h2')).toHaveText(/^(2|-0\.4) \/ 100$/);
  await expect(page.locator('.line')).toContainText('needs 45');
});
test('dates are there until they pass', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-23T10:00:00Z') });
  await page.goto('/');
  await say(page, 'nayab subba ko form kahile samma');
  await expect(page.locator('.line')).toContainText('14 Poush');
  await expect(page.locator('.soon')).toContainText('in 6 days');
  await expect(page.getByRole('article', { name: 'Nayab Subba' })).toContainText('45 minutes');
  await page.clock.setSystemTime(new Date('2027-06-01T10:00:00Z'));
  await page.goto('/');
  await say(page, 'nayab subba ko form kahile samma');
  await expect(page.locator('.line')).toContainText('do not know of a date');
  await expect(page.locator('.soon')).toHaveCount(0);
});
