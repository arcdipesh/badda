import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { PDFDocument } from 'pdf-lib';

/** Where the letter's corners really are, clockwise from the top left. */
const TRUTH = [[0.2092, 0.0637], [0.9683, 0.1614], [0.7853, 0.9494], [0.0067, 0.8674]];
const letter = (type: 'jpg' | 'heic') => ({
  name: `letter.${type}`, mimeType: type === 'jpg' ? 'image/jpeg' : 'image/heic', buffer: readFileSync(new URL(`./fixtures/letter-on-table.${type}`, import.meta.url)),
});

async function choose(page: Page, button: string, files: ReturnType<typeof letter>[]) {
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: button }).click();
  await (await chooser).setFiles(files);
}
const corners = (page: Page) => page.locator('.corner').evaluateAll((list) => list.map((c) => [(c as HTMLElement).style.left, (c as HTMLElement).style.top].map((v) => parseFloat(v) / 100)));

let problems: string[] = [];
test.beforeEach(({ page }) => {
  problems = [];
  page.on('pageerror', (e) => problems.push(e.message));
});
test.afterEach(() => expect(problems).toEqual([]));

test('two photographed papers become one straight A4 PDF', async ({ page }) => {
  await page.goto('/#/t/scan');
  await choose(page, 'Choose photos', [letter('jpg'), letter('jpg')]);
  await expect(page.locator('.corner')).toHaveCount(4, { timeout: 20_000 });
  await expect(page.locator('.mascot')).toHaveAttribute('data-mood', 'explaining');
  const found = await corners(page);
  found.forEach(([x, y], i) => {
    expect(Math.abs(x! - TRUTH[i]![0]!)).toBeLessThan(0.02);
    expect(Math.abs(y! - TRUTH[i]![1]!)).toBeLessThan(0.02);
  });
  const first = await page.locator('.corners img').getAttribute('src');
  // An impatient double tap must not add the page twice.
  await page.getByRole('button', { name: 'Use this page' }).dblclick();
  // The second photo follows by itself.
  await expect(page.locator('.corners img')).not.toHaveAttribute('src', first!, { timeout: 20_000 });
  await page.getByRole('button', { name: 'Use this page' }).click();
  await expect(page.locator('.sheet')).toHaveCount(2, { timeout: 20_000 });

  await page.getByRole('button', { name: 'Turn page 2' }).click();
  await expect.poll(() => page.locator('.sheet img').nth(1).evaluate((i: HTMLImageElement) => i.naturalWidth > i.naturalHeight), { timeout: 15_000 }).toBe(true);
  await page.getByLabel('Look').selectOption('print');
  await expect(page.getByRole('button', { name: 'Save PDF' })).toBeEnabled({ timeout: 25_000 });
  const saving = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Save PDF' }).click();
  const download = await saving;
  expect(download.suggestedFilename()).toBe('scan-2-pages.pdf');
  const pdf = await PDFDocument.load(readFileSync(await download.path()));
  expect(pdf.getPages().map((p) => [Math.round(p.getWidth()), Math.round(p.getHeight())])).toEqual([[595, 842], [842, 595]]);

  await page.getByRole('button', { name: 'Remove page 1' }).click();
  await expect(page.locator('.sheet')).toHaveCount(1);
});

test('corners move by finger and by keyboard', async ({ page }) => {
  await page.goto('/#/t/scan');
  await choose(page, 'Choose photos', [letter('jpg')]);
  const first = page.getByRole('button', { name: 'Top left corner' });
  await expect(first).toBeVisible({ timeout: 20_000 });
  await first.scrollIntoViewIfNeeded();
  const [start] = await corners(page), box = (await first.boundingBox())!, photo = (await page.locator('.corners').boundingBox())!;
  await page.mouse.move(box.x + 20, box.y + 30);
  await page.mouse.down();
  await expect(page.locator('.lens')).toBeVisible();
  await page.mouse.move(box.x + 20 + photo.width * 0.1, box.y + 30 + photo.height * 0.05, { steps: 4 });
  await page.mouse.up();
  await expect(page.locator('.lens')).toHaveCount(0);
  const [moved] = await corners(page);
  expect(moved![0]! - start![0]!).toBeCloseTo(0.1, 1);
  expect(moved![1]! - start![1]!).toBeCloseTo(0.05, 1);
  await first.focus();
  await page.keyboard.press('Shift+ArrowLeft');
  expect((await corners(page))[0]![0]!).toBeCloseTo(moved![0]! - 0.02, 3);
  await page.getByRole('button', { name: 'Whole photo' }).click();
  expect(await corners(page)).toEqual([[0, 0], [1, 0], [1, 1], [0, 1]]);
});

test('an iPhone HEIC photo opens in any browser', async ({ page }) => {
  await page.goto('/#/t/photo');
  await choose(page, 'Choose a photo', [letter('heic')]);
  await expect(page.locator('.facts')).toContainText('600 × 800', { timeout: 40_000 });
  await expect(page.locator('.mascot')).toHaveAttribute('data-mood', 'done');
});
