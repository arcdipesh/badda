import { expect, test } from '@playwright/test';

const say = async (page: import('@playwright/test').Page, words: string) => { const box = page.locator('.box input'); await box.fill(words); await box.press('Enter'); };
test('the way to an office, and on to the letter', async ({ page }) => {
  const outside: string[] = [], problems: string[] = [];
  page.on('request', (r) => { if (!/^(blob|data):/.test(r.url()) && new URL(r.url()).hostname !== 'localhost') outside.push(r.url()); });
  page.on('pageerror', (e) => problems.push(e.message));
  await page.goto('/');
  await say(page, 'driving licence kasari banaune');
  await expect(page.locator('.line')).toContainText('Driving licence');
  await expect(page.locator('.go.many a')).toHaveCount(7);
  await expect(page.getByRole('link', { name: /Bagmati/ })).toHaveAttribute('href', 'https://edlvrs.bagamati.gov.np/');
  await expect(page.getByRole('link', { name: /Bagmati/ })).toHaveAttribute('rel', /noopener/);
  await say(page, 'nagarikta harayo ke garne');
  await expect(page.getByRole('article')).toContainText('Number and date of the old certificate');
  await page.getByRole('button', { name: 'Write the nibedan' }).click();
  await expect(page.locator('.paper .subject')).toHaveText('विषय: नागरिकताको प्रतिलिपि पाऊँ।');
  await say(page, 'yo site sarkari ho? https://nepalpolice.gov.np.report-online.com');
  await expect(page.locator('.line')).toContainText('not a government address');
  await page.getByRole('button', { name: 'Police report' }).click();
  await expect(page.getByRole('link', { name: /opcr\.nepalpolice\.gov\.np/ })).toBeVisible();
  // Badda shows the way. He does not go there himself.
  expect(outside).toEqual([]);
  expect(problems).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});

test('a district office by its name, and fees with their source', async ({ page }) => {
  await page.goto('/');
  const box = page.getByRole('textbox', { name: 'Ask Badda' });
  await box.fill('kaski ko cdo office');
  await box.press('Enter');
  await expect(page.getByRole('link', { name: /District Administration Office, Kaski/ })).toHaveAttribute('href', 'https://daokaski.moha.gov.np/');
  await page.getByLabel('Choose your district').selectOption({ label: 'Sindhupalchok' });
  await expect(page.getByRole('link', { name: /Sindhupalchok/ })).toHaveAttribute('href', 'https://daosindhulpalchok.moha.gov.np/');
  await page.getByRole('button', { name: 'Passport', exact: true }).click();
  await expect(page.locator('.service')).toContainText('Rs 5,000');
  await expect(page.locator('.service')).toContainText('Baitadi, 8 Poush 2083');
});
