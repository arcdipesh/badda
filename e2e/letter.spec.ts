import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { PDFDocument } from 'pdf-lib';

const paper = (page: Page) => page.locator('.paper');
const say = async (page: Page, words: string) => { const box = page.locator('.box input'); await box.fill(words); await box.press('Enter'); };
const problems: string[] = [];
test.beforeEach(async ({ page }) => { problems.length = 0; page.on('pageerror', (e) => problems.push(e.message)); await page.goto('/'); });
test.afterEach(async ({ page }) => {
  expect(problems).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});

test('one sentence writes the letter, the next ones fill it in, and it prints', async ({ page }) => {
  await say(page, 'bholi dekhi 3 din ko bida ko nibedan lekhideu, birami chu');
  await expect(paper(page).locator('.subject')).toHaveText('विषय: बिदा पाऊँ।');
  await expect(paper(page).locator('.body')).toContainText('स्वास्थ्य ठीक नभएकोले');
  await expect(paper(page).locator('.body')).toContainText('देखि ३ दिन');
  await say(page, 'mero naam Ram Thapa ho');
  await expect(paper(page).locator('.sign')).toContainText('नाम: राम थापा');
  await say(page, '5 din ko banau');
  await expect(paper(page).locator('.body')).toContainText('देखि ५ दिन');
  const saving = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Save as PDF' }).click();
  const pdf = await PDFDocument.load(readFileSync(await (await saving).path()));
  expect(pdf.getPageCount()).toBe(1);
  expect(Math.round(pdf.getPage(0).getWidth())).toBe(595);
  await expect(page.locator('.desk li')).toHaveText(/nibedan-leave\.pdf/);
  // A question about the calendar is not about the letter.
  await say(page, 'aaja kati gate ho');
  await expect(page).toHaveURL(/#\/t\/dates/);
});

test('the letter as a Word file, by button and by asking', async ({ page }) => {
  await say(page, '3 din ko bida ko nibedan');
  await expect(paper(page)).toBeVisible();
  const saving = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Save as Word' }).click();
  const saved = await saving, file = readFileSync(await saved.path());
  expect(saved.suggestedFilename()).toBe('nibedan-leave.docx');
  expect(file.subarray(0, 2).toString()).toBe('PK');
  expect(file.toString('utf8')).toContain('बिदा पाऊँ।');
  await expect(page.locator('.desk li')).toHaveText(/nibedan-leave\.docx/);
  // The letter is still open, and can still be changed.
  await say(page, '5 din ko banau');
  await expect(paper(page).locator('.body')).toContainText('देखि ५ दिन');
  await say(page, 'pdf banau');
  await expect(page.locator('.desk li')).toHaveText(/nibedan-leave\.pdf/);
  await say(page, 'word ma banau');
  await expect(page.locator('.desk li')).toHaveText(/nibedan-leave\.docx/);
});

test('the form, the languages and the person’s own words', async ({ page }) => {
  await say(page, 'nibedan lekhideu');
  await page.getByRole('button', { name: 'Residence recommendation' }).click();
  await page.getByLabel('Your name').fill('Ram Zorblax');
  await page.getByLabel('District').fill('Kaski');
  await page.getByLabel('Ward', { exact: true }).fill('5');
  await expect(paper(page).locator('.to')).toContainText('कास्की');
  await expect(paper(page).locator('.to')).toContainText('वडा नं. ५');
  // An unknown name stays as it was typed until the person takes the spelling.
  await expect(paper(page).locator('.sign')).toContainText('Ram Zorblax');
  await page.getByRole('button', { name: /^राम/ }).click();
  await expect(paper(page).locator('.sign')).toContainText('राम');
  await page.getByLabel('Language of the letter').selectOption('en');
  await expect(paper(page).locator('.to')).toContainText('Kaski');
  await expect(paper(page).locator('.date')).toContainText('Date:');
  await page.getByRole('button', { name: 'Change the words' }).click();
  await page.getByLabel('Words of the letter').fill('Please help me.');
  await page.getByRole('button', { name: 'Copy the words' }).click();
  await expect(page.getByRole('button', { name: 'Copied' })).toBeVisible();
  // Details are only kept when asked.
  await page.reload();
  await page.getByRole('button', { name: 'Leave', exact: true }).click();
  await expect(page.getByLabel('Your name')).toHaveValue('');
  await page.getByLabel('Your name').fill('Sita Gurung');
  await page.getByLabel('Remember my details on this device').check();
  await expect(page.getByLabel('Your name')).toHaveValue('सीता गुरुङ');
  await page.reload();
  await page.getByRole('button', { name: 'Leave', exact: true }).click();
  await expect(page.getByLabel('Your name')).toHaveValue('सीता गुरुङ');
});

test('copying works where the browser refuses the new way', async ({ page }) => {
  await page.evaluate(() => { navigator.clipboard.writeText = () => Promise.reject(new Error('refused')); });
  await say(page, 'bida ko nibedan');
  await page.evaluate(() => document.addEventListener('copy', () => (document.title = String(getSelection() || (document.activeElement as HTMLTextAreaElement).value).slice(0, 5))));
  await page.getByRole('button', { name: 'Copy the words' }).click();
  await expect(page.getByRole('button', { name: 'Copied' })).toBeVisible();
  await expect(page).toHaveTitle('मिति:');
});
