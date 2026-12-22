import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';

/** Sends files the way Android's share sheet does: a form that the offline worker catches. */
async function shareTo(page: Page, files: { name: string; type: string; body: Buffer }[]) {
  await page.goto('/');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await Promise.all([page.waitForURL('**/#/open'), page.evaluate((list) => {
    const form = document.createElement('form');
    form.method = 'POST';
    form.action = '/open';
    form.enctype = 'multipart/form-data';
    const input = document.createElement('input');
    const box = new DataTransfer();
    for (const { name, type, body } of list) box.items.add(new File([Uint8Array.from(atob(body), (c) => c.charCodeAt(0))], name, { type }));
    Object.assign(input, { type: 'file', name: 'files', multiple: true, files: box.files });
    form.append(input);
    document.body.append(form);
    form.submit();
  }, files.map((f) => ({ ...f, body: f.body.toString('base64') })))]);
}
const photo = { name: 'चिठी letter.jpg', type: 'image/jpeg', body: readFileSync('e2e/fixtures/letter-on-table.jpg') };

test.describe('files from other apps', () => {
  // Only Chrome's engine has a share target, and it is the only one Android uses here.
  test.skip(({ browserName }) => browserName !== 'chromium');

  test('a shared photo goes to the tool the person picks', async ({ page }) => {
    let posted = 0;
    page.on('response', (r) => r.request().method() === 'POST' && !r.fromServiceWorker() && posted++);
    await shareTo(page, [photo]);
    await expect(page.locator('.line')).toHaveText('Got it. What shall we do with it?');
    await expect(page.getByText('चिठी letter.jpg')).toBeVisible();
    await expect(page.locator('.chips button')).toHaveText([/scan/i, /text/i, /pdf/i, /100 KB/, /Turn/, /link/i]);
    await page.locator('.chips button').nth(3).click();
    await expect(page.locator('.line')).toHaveText(/^Done\. 151\sKB is now \d+\sKB\.$/);
    expect(posted).toBe(0);
    // It is opened once, not again after a reload.
    await page.goto('/#/open');
    await page.reload();
    await expect(page.locator('.line')).toContainText('No file came through');
  });

  test('a table goes straight into statistics', async ({ page }) => {
    await shareTo(page, [{ name: 'marks.csv', type: 'text/csv', body: Buffer.from('math,science\n12,14\n15,18\n18,17\n20,22\n') }]);
    await page.getByRole('button', { name: 'Averages and tests' }).click();
    await expect(page.locator('textarea')).toHaveValue(/math,science/);
  });

  test('several photos become pages, and a mix that no tool takes is explained', async ({ page }) => {
    await shareTo(page, [photo, { ...photo, name: 'b.jpg' }]);
    await expect(page.locator('.chips button')).toHaveText([/scan/i, /pdf/i, /board/]);
    await page.locator('.chips button').nth(1).click();
    await expect(page.locator('.files:not(.done) li')).toHaveCount(2);
    await shareTo(page, [{ name: 'x.pdf', type: 'application/pdf', body: Buffer.from('%PDF-1.4') }, { name: 'x.csv', type: 'text/csv', body: Buffer.from('a\n1') }]);
    await expect(page.locator('.problem')).toContainText('no tool that opens these files together');
  });
});

test('the install guide opens on the way for this device', async ({ page, browserName, isMobile }) => {
  await page.goto('/#/settings');
  const open = page.locator('.ways[open] summary');
  await expect(open).toHaveText(browserName === 'webkit' ? /iPhone/ : isMobile ? /Android/ : /Computer/);
});
