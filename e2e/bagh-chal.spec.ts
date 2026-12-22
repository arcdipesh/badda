import { expect, test } from '@playwright/test';

const point = (r: number, c: number) => new RegExp(`row ${r}, column ${c}:`);

test('a game of Bagh-Chal: Badda answers, undo works', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('textbox', { name: 'Ask Badda' }).fill('badda bagh chal khelum na');
  await page.keyboard.press('Enter');
  await expect(page.locator('.board .tiger')).toHaveCount(4);
  await expect(page.locator('.line')).toHaveText('La aau, khelaun!');
  await page.getByRole('button', { name: point(1, 3) }).click();
  await expect(page.locator('.board .goat')).toHaveCount(1);
  await expect(page.locator('.line')).toHaveText('Timro palo.', { timeout: 10_000 });
  await expect(page.locator('.facts')).toContainText('19');
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.locator('.board .goat')).toHaveCount(0);
  await expect(page.locator('.facts')).toContainText('20');
});

test('as tigers, Badda moves first and tigers move by keyboard', async ({ page }) => {
  await page.goto('/#/t/bagh-chal');
  await page.getByLabel('You play').selectOption('tiger');
  await expect(page.locator('.board .goat')).toHaveCount(1, { timeout: 10_000 });
  const tiger = page.locator('.board .tiger[tabindex="0"]').first();
  await tiger.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.board .held')).toHaveCount(1);
  await page.locator('.board .target').first().press('Enter');
  await expect(page.locator('.board .goat')).toHaveCount(2, { timeout: 10_000 });
});
