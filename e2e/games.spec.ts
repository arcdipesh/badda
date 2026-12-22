import { expect, test, type Page } from '@playwright/test';

const problems: string[] = [];
test.beforeEach(({ page }) => { problems.length = 0; page.on('pageerror', (e) => problems.push(e.message)); });
test.afterEach(() => expect(problems).toEqual([]));
const fits = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
const ask = async (page: Page, text: string) => {
  await page.goto('/');
  await page.getByRole('textbox', { name: 'Ask Badda' }).fill(text);
  await page.keyboard.press('Enter');
};
const spot = (page: Page, r: number, c: number) => page.getByRole('button', { name: new RegExp(`row ${r}, column ${c}:`) });

test('a plain "let\'s play" offers every game', async ({ page }) => {
  await ask(page, 'game khelne');
  for (const name of ['Bagh-Chal', 'Callbreak', 'Tin Guti']) await expect(page.getByRole('main').getByText(name, { exact: true })).toBeVisible();
});

test('Tin Guti: the middle is closed at first, Badda answers, undo works', async ({ page }) => {
  await ask(page, 'tin guti khelum');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Tin Guti');
  await expect(spot(page, 2, 2)).toHaveAttribute('aria-disabled', 'true');
  await spot(page, 1, 1).click();
  await expect(page.locator('.board .tiger')).toHaveCount(1, { timeout: 10_000 });
  await expect(page.locator('.board .goat')).toHaveCount(1);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.locator('.board .goat, .board .tiger')).toHaveCount(0);
  await page.getByLabel('Who starts').selectOption('second');
  await expect(page.locator('.board .tiger')).toHaveCount(1, { timeout: 10_000 });
  await fits(page);
});

test('Callbreak: a whole deal, by the rules, ends with a score', async ({ page }) => {
  test.setTimeout(180_000);
  await page.clock.install();
  await ask(page, 'callbreak khelum');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Callbreak');
  const hand = page.locator('.hand .card'), calls = page.getByRole('group', { name: 'How many tricks will you take?' });
  await expect(hand).toHaveCount(13);
  await fits(page);
  await page.getByLabel('Level').selectOption('easy');
  const step = async () => { await page.clock.runFor(1400); };
  for (let i = 0; i < 12 && !(await calls.isVisible()); i++) await step();
  await calls.getByRole('button', { name: '2', exact: true }).click();
  const score = page.getByRole('heading', { name: 'Score' });
  for (let i = 0; i < 200 && !(await score.isVisible()); i++) {
    const open = page.locator('.hand .card:enabled');
    if (await open.count()) { await open.first().click(); if ((await hand.count()) === 12) await fits(page); } else await step();
  }
  await expect(score).toBeVisible();
  // Thirteen tricks were taken in all, and every call is scored.
  const seats = await page.locator('.seat p span').allInnerTexts();
  expect(seats.map((s) => Number(s.split(' of ')[0])).reduce((a, b) => a + b)).toBe(13);
  await expect(page.locator('table tbody tr').first().locator('td')).toHaveText([/^−?\d\.\d$/, /^−?\d\.\d$/, /^−?\d\.\d$/, /^−?\d\.\d$/]);
  await page.getByRole('button', { name: 'Next deal' }).click();
  await expect(hand).toHaveCount(13);
  await expect(page.getByText('Deal 2 of 5')).toBeVisible();
});
