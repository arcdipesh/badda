import { expect, test } from '@playwright/test';

const box = 'Type Nepali words in English letters';
const result = '.typed';

test('romanized words become Nepali while typing, and a wrong one can be changed', async ({ page, context, browserName }) => {
  await page.goto('/#/t/typing');
  await page.getByLabel(box).pressSequentially('mero kaka ko ghar 2 tala ko chha.', { delay: 5 });
  await expect(page.locator(result)).toHaveText('मेरो काका को घर २ तल को छ।');
  await page.locator(result).getByRole('button', { name: 'तल' }).click();
  await page.getByRole('group', { name: 'Other spellings of tala' }).getByRole('button', { name: 'तला', exact: true }).click();
  await expect(page.locator(result)).toHaveText('मेरो काका को घर २ तला को छ।');
  await page.getByLabel(/Join endings/).check();
  await expect(page.locator(result)).toHaveText('मेरो काकाको घर २ तलाको छ।');

  if (browserName === 'chromium') {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.getByRole('button', { name: 'Copy' }).click();
    await expect(page.getByRole('button', { name: 'Copied' })).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('मेरो काकाको घर २ तलाको छ।');
  }
  // The choice is remembered.
  await page.reload();
  await page.getByLabel(box).fill('tala');
  await expect(page.locator(result)).toHaveText('तला');
});

test('"ma" is settled for one place only', async ({ page }) => {
  await page.goto('/#/t/typing');
  await page.getByLabel(box).fill('ma ghar ma chhu');
  await expect(page.locator(result)).toHaveText('म घर मा छु');
  await page.locator(result).getByRole('button', { name: 'मा' }).click();
  await page.locator('.spellings').getByRole('button', { name: 'माँ', exact: true }).click();
  await expect(page.locator(result)).toHaveText('म घर माँ छु');
});

test('a request can carry its own words, and it works offline', async ({ page, context, browserName }) => {
  await page.goto('/');
  await page.getByRole('textbox', { name: 'Ask Badda' }).fill('malai bhok lagyo lai nepali ma lekha');
  await page.keyboard.press('Enter');
  await expect(page.locator(result)).toHaveText('मलाई भोक लाग्यो');
  // Playwright cannot take WebKit offline with a service worker.
  if (browserName !== 'chromium') return;
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await page.getByLabel(box).fill('namaste');
  await expect(page.locator(result)).toHaveText('नमस्ते');
  await context.setOffline(true);
  await page.reload();
  await page.getByLabel(box).fill('dhanyabad');
  await expect(page.locator(result)).toHaveText('धन्यवाद');
});
