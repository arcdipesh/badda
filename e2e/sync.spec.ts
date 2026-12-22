import { expect, test, type Page } from '@playwright/test';

test.use({ serviceWorkers: 'block' });
const said = (page: Page) => page.locator('.line');
const ask = async (page: Page, text: string) => {
  await page.goto('/#/');
  await page.getByRole('textbox', { name: 'Ask Badda' }).fill(text);
  await page.keyboard.press('Enter');
  await expect(page.getByRole('textbox', { name: 'Ask Badda' })).toHaveCount(0);
};
const check = async (page: Page) => {
  await page.goto('/#/sync');
  await page.getByRole('button', { name: 'Check now' }).click();
  await expect(said(page)).toHaveText('Everything is the same now.');
};
const history = async (page: Page) => { await page.goto('/#/history'); return page.locator('.picks button').allInnerTexts(); };

test('two devices share one history, and the server sees only locked bytes', async ({ page: phone, browser }) => {
  const sent: string[] = [];
  phone.on('request', (r) => { if (r.url().includes('/api/')) sent.push(r.url() + (r.postDataBuffer()?.toString('latin1') ?? '')); });
  await phone.goto('/');
  await ask(phone, '8 aana lai sq ft ma');
  expect(sent).toEqual([]);
  await phone.goto('/#/settings');
  await phone.getByRole('link', { name: 'Your other devices: Off' }).click();
  await phone.getByRole('button', { name: 'Turn on' }).click();
  await expect(said(phone)).toHaveText("It's on. Now add your other device.");
  const code = (await phone.locator('.found').innerText()).trim();
  expect(code).toMatch(/^([0-9A-Z]{5}-){4}[0-9A-Z]{5}$/);
  expect(await phone.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  expect(sent.length).toBeGreaterThan(1);
  for (const secret of [code, code.replaceAll('-', ''), 'aana']) expect(sent.join('\n')).not.toContain(secret);

  const other = await browser.newContext({ serviceWorkers: 'block' }), laptop = await other.newPage();
  await laptop.goto('/');
  await ask(laptop, 'bagh chal');
  await laptop.goto(`/#/sync/${code.replaceAll('-', '')}`);
  await expect(laptop.getByText('Use only a code from your own device.', { exact: false })).toBeVisible();
  await laptop.getByRole('button', { name: 'Join' }).click();
  // The code leaves the address once it is used.
  await expect(laptop).toHaveURL(/#\/sync$/);
  expect((await history(laptop)).sort()).toEqual(['8 aana lai sq ft ma', 'bagh chal']);
  await check(phone);
  expect((await history(phone)).sort()).toEqual(['8 aana lai sq ft ma', 'bagh chal']);

  // Deleting on one deletes on the other.
  await laptop.getByRole('button', { name: 'Delete history' }).click();
  await check(laptop);
  await check(phone);
  expect(await history(phone)).toEqual([]);

  // Ended for everyone, and nobody brings it back.
  await laptop.goto('/#/sync');
  await laptop.getByRole('button', { name: 'Delete the locked copy' }).click();
  await expect(said(laptop)).toHaveText('Deleted. Nothing more is sent.');
  await phone.goto('/#/sync');
  await phone.getByRole('button', { name: 'Check now' }).click();
  await expect(said(phone)).toHaveText('This was stopped on another device.');
  await expect(phone.getByRole('button', { name: 'Turn on' })).toBeVisible();
  await other.close();
});

test('opening Badda again brings what is new, and a wrong code changes nothing', async ({ page: phone, browser }) => {
  await phone.goto('/#/sync');
  await phone.getByRole('button', { name: 'Turn on' }).click();
  await expect(said(phone)).toHaveText("It's on. Now add your other device.");
  const code = (await phone.locator('.found').innerText()).trim().toLowerCase();
  const other = await browser.newContext({ serviceWorkers: 'block' }), laptop = await other.newPage();
  await laptop.goto('/#/sync');
  const box = laptop.getByLabel('Code from your other device');
  await box.fill('ABCDE-ABCDE-ABCDE-ABCDE-ABCDE');
  await laptop.getByRole('button', { name: 'Join' }).click();
  await expect(said(laptop)).toHaveText('I found nothing for that code. Check it once more.');
  await box.fill(code);
  await laptop.getByRole('button', { name: 'Join' }).click();
  await expect(said(laptop)).toHaveText('Everything is the same now.');
  await ask(laptop, 'tin guti');
  await check(laptop);
  await phone.reload();
  await expect.poll(() => history(phone)).toEqual(['tin guti']);
  await other.close();
});
