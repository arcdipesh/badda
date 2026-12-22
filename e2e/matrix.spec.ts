import { expect, test } from '@playwright/test';

test('a matrix from the box is worked out with its steps', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('textbox', { name: 'Ask Badda' }).fill('inverse of matrix [2 1; 5 3]');
  await page.keyboard.press('Enter');
  await expect(page.locator('.answer .matrix td')).toHaveText(['3', '−1', '−5', '2']);
  await expect(page.locator('.steps li').nth(1)).toContainText('R₁ → (1/2)R₁');
  await page.getByLabel('A, row 1, column 1', { exact: true }).fill('10/3');
  await page.getByLabel('A, row 2, column 1', { exact: true }).fill('10');
  await expect(page.locator('.answer')).toContainText('no inverse');
});

test('sizes, a pasted block and the other kinds of work', async ({ page }) => {
  await page.goto('/#/t/algebra');
  await page.getByRole('button', { name: 'Matrix' }).click();
  await page.getByRole('button', { name: 'Fill in an example' }).click();
  await expect(page.locator('.answer')).toHaveText('−1');
  await page.getByLabel('What to do').selectOption('solve');
  await expect(page.locator('.answer .result')).toHaveCount(3);
  await page.getByLabel('A, row 1, column 1', { exact: true }).evaluate((box) => {
    // Firefox empties the data of a made-up ClipboardEvent, so this one carries its own.
    const event = new Event('paste', { bubbles: true, cancelable: true });
    Object.defineProperty(event, 'clipboardData', { value: { getData: () => '2\t0\n0\t3' } });
    box.dispatchEvent(event);
  });
  await expect(page.getByLabel('Rows of A')).toHaveValue('2');
  await page.getByLabel('What to do').selectOption('eigen');
  await expect(page.locator('.answer .pairs')).toHaveCount(2);
  await page.getByLabel('A, row 1, column 1', { exact: true }).fill('two');
  await expect(page.locator('.problem')).toHaveText('One of the boxes is not a number.');
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});
