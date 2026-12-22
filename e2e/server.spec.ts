import { expect, test, type Page } from '@playwright/test';

// These talk to Badda's real server code, running inside `pnpm preview`.
async function share(page: Page, name = 'notice.txt', text = 'Namaste from Badda') {
  await page.goto('/#/t/share');
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Choose a file and make a link' }).click();
  await (await chooser).setFiles({ name, mimeType: 'text/plain', buffer: Buffer.from(text) });
}
/** Badda's own line. The note about a new version is a status too. */
const said = (page: Page) => page.locator('.line');

test('a file goes from one person to another, and can be stopped', async ({ page, browser }) => {
  const sent: { url: string; body: string }[] = [];
  page.on('request', (r) => r.url().includes('/api/') && sent.push({ url: r.url(), body: r.postDataBuffer()?.toString('latin1') ?? '' }));
  await share(page);
  await expect(said(page)).toHaveText('Your link is ready.');
  const link = (await page.locator('.found').textContent())!;
  expect(link).toMatch(/\/#\/t\/share\/[\w-]{22}\.[\w-]{43}$/);

  // Neither the key, the name nor the words were sent.
  const key = link.split('.').at(-1)!;
  expect(sent).toHaveLength(1);
  for (const secret of [key, 'notice', 'Namaste']) expect(sent[0]!.url + sent[0]!.body).not.toContain(secret);

  const other = await (await browser.newContext()).newPage();
  const asked: string[] = [];
  other.on('request', (r) => asked.push(r.url()));
  await other.goto(link);
  await expect(said(other)).toHaveText('Someone sent you a file.');
  await expect(other.locator('.found')).toContainText('notice.txt');
  expect(asked.some((url) => url.includes(key))).toBe(false);
  const download = other.waitForEvent('download');
  await other.getByRole('button', { name: 'Save file' }).click();
  expect((await download).suggestedFilename()).toBe('notice.txt');

  await page.reload();
  await expect(page.getByRole('heading', { name: 'notice.txt' })).toBeVisible();
  await page.getByRole('button', { name: 'Stop sharing' }).click();
  await expect(said(page)).toContainText('Stopped.');
  await expect(page.getByRole('heading', { name: 'notice.txt' })).toHaveCount(0);
  await other.reload();
  await expect(said(other)).toContainText('has run out');
  await other.context().close();
});

test('a broken or half link is explained', async ({ page }) => {
  await share(page);
  const link = (await page.locator('.found').textContent())!;
  await page.goto('/#/t/share/half');
  await expect(said(page)).toContainText('has run out');
  await page.goto(link.replace(/\..{4}/, '.AAAA'));
  await expect(said(page)).toContainText("doesn't open");
});

test('files that could harm, or are too big, are refused before anything is sent', async ({ page }) => {
  let sent = 0;
  page.on('request', (r) => r.url().includes('/api/') && sent++);
  await share(page, 'game.apk');
  await expect(said(page)).toContainText("can't share that kind");
  await share(page, 'big.txt', 'x'.repeat(10 * 1024 * 1024 + 1));
  await expect(said(page)).toContainText('over 10 MB');
  expect(sent).toBe(0);
});

test('a missed request can be sent as feedback', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('textbox', { name: 'Ask Badda' }).fill('mausam kasto chha');
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: "Badda didn't get it? Teach him" }).click();
  await expect(page.getByLabel('What you asked')).toHaveValue('mausam kasto chha');
  await page.getByLabel('What you wanted').selectOption('other');
  await page.getByLabel(/slang word/).fill('mausam = weather');
  const request = page.waitForRequest('**/api/feedback');
  await page.getByRole('button', { name: 'Send to Badda' }).click();
  expect(Object.keys((await request).postDataJSON()).sort()).toEqual(['lang', 'note', 'opened', 'said', 'version', 'wanted']);
  await expect(said(page)).toContainText('Thank you!');
  await expect(page.getByLabel('What you asked')).toHaveValue('');
  await expect(page.getByRole('button', { name: 'Send to Badda' })).toBeDisabled();
});

test('feedback that does not go through is not lost', async ({ page }) => {
  await page.route('**/api/feedback', (r) => r.fulfill({ status: 503, json: { problem: 'busy' } }));
  await page.goto('/#/feedback');
  await page.getByLabel('What you asked').fill('kei bhanyo');
  await page.getByRole('button', { name: 'Send to Badda' }).click();
  await expect(said(page)).toContainText("didn't go through");
  await expect(page.getByLabel('What you asked')).toHaveValue('kei bhanyo');
});

test('the privacy page opens from settings', async ({ page }) => {
  await page.goto('/#/settings');
  await page.getByRole('link', { name: 'Privacy' }).click();
  await expect(page.getByRole('heading', { name: 'Privacy at Badda' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});
