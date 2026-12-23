import { expect, test } from '@playwright/test';

const say = async (page: import('@playwright/test').Page, words: string) => { const box = page.locator('.box input'); await box.fill(words); await box.press('Enter'); };
test('an old address becomes the one of today, then a letter', async ({ page }) => {
  const outside: string[] = [], problems: string[] = [];
  page.on('request', (r) => { if (!/^(blob|data):/.test(r.url()) && new URL(r.url()).hostname !== 'localhost') outside.push(r.url()); });
  page.on('pageerror', (e) => problems.push(e.message));
  await page.goto('/');
  await say(page, 'Chainpur gabisa ahile kun palika');
  await expect(page.locator('.line')).toContainText('More than one place');
  await page.getByRole('button', { name: 'Chainpur VDC, Chitwan' }).click();
  await expect(page.locator('.line')).toContainText('Which ward');
  // The next sentence goes to the open page: only a number, then another place.
  await say(page, '4');
  await expect(page.getByRole('article')).toContainText('खैरहनी नगरपालिका');
  await say(page, 'imadol lalitpur 5');
  await expect(page.locator('.line')).toContainText('Mahalaxmi Municipality');
  await expect(page.getByRole('article')).toContainText('Only one list has this place');
  await page.getByRole('button', { name: 'Old places in this ward' }).click();
  await expect(page.locator('.address dl')).toContainText('Imadol VDC');
  await say(page, 'Barpak gabisa 6');
  await page.getByRole('button', { name: 'Nibedan to the ward' }).click();
  await expect(page.locator('.paper .subject')).toHaveText('विषय: ठेगाना प्रमाणित गरिपाऊँ।');
  await expect(page.locator('.paper')).toContainText('बारपाक गाविस वडा नं. ६, गोरखा');
  await expect(page.locator('.paper .to')).toContainText('बारपाक सुलीकोट गाउँपालिका, वडा नं. २');
  expect(outside).toEqual([]);
  expect(problems).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});
test('other requests still get through while it is open', async ({ page }) => {
  await page.goto('/');
  await say(page, 'purano thegana');
  await say(page, 'aaja kati gate ho');
  await expect(page.getByRole('heading', { level: 1 })).not.toContainText('address');
});
