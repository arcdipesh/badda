import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';

/** Leaves nothing behind: whatever it puts on the server, it deletes. */
const { version } = JSON.parse(readFileSync('package.json', 'utf8')) as { version: string };
const problems: string[] = [];
test.beforeEach(({ page }) => {
  problems.length = 0;
  page.on('pageerror', (e) => problems.push(e.message));
  page.on('console', (m) => { if (/Content Security Policy|Refused to/i.test(m.text())) problems.push(m.text()); });
});
test.afterEach(() => expect(problems).toEqual([]));
const said = (page: Page) => page.locator('.line');
const ask = async (page: Page, text: string) => {
  await page.goto('/#/');
  await page.getByRole('textbox', { name: 'Ask Badda' }).fill(text);
  await page.keyboard.press('Enter');
};
const letter = { name: 'notice.txt', mimeType: 'text/plain', buffer: Buffer.from('Badda live check') };

test('the newest version is on, with its safety headers', async ({ page }) => {
  const answer = await page.goto('/');
  await expect(page.getByRole('textbox', { name: 'Ask Badda' })).toBeVisible();
  await expect(page.locator('.strip')).toContainText(/\d{4}/);
  await page.goto('/#/settings');
  const shown = /[\d.]+\d/.exec(await page.getByText(/^Version /).innerText())![0];
  console.log(`site has ${shown}, the repository has ${version}`);
  console.log(`server features built in: ${await page.getByRole('link', { name: /Your other devices/ }).count() ? 'yes' : 'no'}; AI switch: ${await page.getByLabel('Ask an AI when Badda does not understand').count() ? 'yes' : 'no'}`);
  expect.soft(shown).toBe(version);
  expect(answer!.headers()['content-security-policy']).toContain("default-src 'self'");
});

test('every big file is there', async ({ page, baseURL }) => {
  await page.goto('/');
  for (const path of ['ocr/nep.traineddata.gz', 'ocr/eng.traineddata.gz', 'cutout/u2netp.onnx', 'heic/libheif.wasm', 'nepali/words.txt', 'privacy.html']) {
    const got = await page.request.get(`${baseURL}/${path}`);
    expect.soft(got.status(), path).toBe(200);
    expect.soft((await got.body()).length, path).toBeGreaterThan(3000);
  }
});

test('it works without internet after one visit', async ({ page, context, browserName }) => {
  test.skip(browserName !== 'chromium', 'Playwright cannot do this with WebKit');
  await page.goto('/');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForTimeout(8000);
  await page.reload();
  await context.setOffline(true);
  await page.reload();
  await ask(page, '8 aana lai ropani ma');
  await expect(page).toHaveURL(/land-units$/);
  await ask(page, 'callbreak');
  await expect(page.locator('.hand .card').first()).toBeVisible();
  await context.setOffline(false);
});

test('real papers come back', async ({ page }) => {
  await ask(page, 'research paper about landslide in Nepal');
  await expect(page.locator('.paper').first()).toBeVisible({ timeout: 30_000 });
});

test('a share link works from end to end, and stops', async ({ page, browser }) => {
  await page.goto('/#/settings');
  test.skip(!await page.getByRole('link', { name: /Your other devices/ }).count(), 'the server part is not switched on');
  await page.goto('/#/t/share');
  const chooser = page.waitForEvent('filechooser');
  await page.locator('.actions button').last().click();
  await (await chooser).setFiles(letter);
  await expect(said(page)).toHaveText('Your link is ready.', { timeout: 30_000 });
  const link = (await page.locator('.found').textContent())!, other = await (await browser.newContext()).newPage();
  await other.goto(link);
  await expect(said(other)).toHaveText('Someone sent you a file.', { timeout: 30_000 });
  await page.reload();
  await page.getByRole('button', { name: 'Stop sharing' }).click();
  await expect(said(page)).toContainText('Stopped.');
  await other.context().close();
});

test('two devices keep the same history, then the copy is deleted', async ({ page, browser }) => {
  await page.goto('/#/settings');
  test.skip(!await page.getByRole('link', { name: /Your other devices/ }).count(), 'the server part is not switched on');
  await ask(page, '8 aana lai ropani ma');
  await page.goto('/#/sync');
  await page.getByRole('button', { name: 'Turn on' }).click();
  await expect(said(page)).toHaveText("It's on. Now add your other device.", { timeout: 30_000 });
  const code = (await page.locator('.found').innerText()).trim(), other = await (await browser.newContext()).newPage();
  await other.goto('/#/sync');
  await other.getByLabel('Code from your other device').fill(code);
  await other.getByRole('button', { name: 'Join' }).click();
  await expect(said(other)).toHaveText('Everything is the same now.', { timeout: 30_000 });
  await other.goto('/#/history');
  await expect(other.locator('.picks')).toContainText('8 aana lai ropani ma');
  await page.getByRole('button', { name: 'Delete the locked copy' }).click();
  await expect(said(page)).toHaveText('Deleted. Nothing more is sent.', { timeout: 30_000 });
  await other.context().close();
});
