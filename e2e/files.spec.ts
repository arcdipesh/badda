import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { PDFDocument, StandardFonts } from 'pdf-lib';
import QRCode from 'qrcode';

type Upload = { name: string; mimeType: string; buffer: Buffer };

async function choose(page: Page, button: string, files: Upload | Upload[]) {
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: button }).click();
  await (await chooser).setFiles(files);
}
async function saved(page: Page, at = 0): Promise<{ name: string; bytes: Buffer }> {
  const saving = page.waitForEvent('download');
  await page.locator('.done li').nth(at).getByRole('button', { name: 'Save' }).click();
  const download = await saving;
  return { name: download.suggestedFilename(), bytes: readFileSync(await download.path()) };
}
/** Draws lines of text the way a printed page looks. */
async function picture(page: Page, lines: string[], type = 'image/png'): Promise<Buffer> {
  const url = await page.evaluate(async ([text, format]) => {
    await document.fonts.load('600 48px Mukta', text!);
    const canvas = document.createElement('canvas');
    canvas.width = 1100;
    canvas.height = 1500;
    const paper = canvas.getContext('2d')!;
    paper.fillStyle = '#fff';
    paper.fillRect(0, 0, 1100, 1500);
    paper.fillStyle = '#111';
    paper.font = '600 48px Mukta';
    text!.split('\n').forEach((line, i) => paper.fillText(line, 80, 160 + i * 100));
    return canvas.toDataURL(format);
  }, [lines.join('\n'), type]);
  return Buffer.from(url.split(',')[1]!, 'base64');
}
async function makePdf(pages: number): Promise<Buffer> {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  for (let i = 1; i <= pages; i++) pdf.addPage([400, 500 + i]).drawText(`Page ${i}`, { x: 50, y: 400, size: 40, font });
  return Buffer.from(await pdf.save());
}
const pdfFile = (name: string, buffer: Buffer): Upload => ({ name, mimeType: 'application/pdf', buffer });

let problems: string[] = [];
test.beforeEach(({ page }) => {
  problems = [];
  page.on('pageerror', (e) => problems.push(e.message));
});
test.afterEach(() => expect(problems).toEqual([]));

test('printed Nepali and English are read from a photo', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto('/#/t/read-text');
  const buffer = await picture(page, ['नेपाल सरकार', 'काठमाडौं महानगरपालिका', 'Building permit number 4821']);
  await choose(page, 'Choose a photo', { name: 'a.png', mimeType: 'image/png', buffer });
  await expect(page.locator('textarea')).toHaveValue(/नेपाल सरकार/, { timeout: 90_000 });
  await expect(page.locator('textarea')).toHaveValue(/Building permit number 4821/);
  await expect(page.locator('.line')).toHaveText("Here's what it says.");
});

test('a QR code is read and its link can be opened', async ({ page }) => {
  await page.goto('/#/t/read-text');
  await choose(page, 'Choose a photo', { name: 'qr.png', mimeType: 'image/png', buffer: await QRCode.toBuffer('https://badda.org/hello', { width: 500 }) });
  await expect(page.locator('.found')).toHaveText('https://badda.org/hello', { timeout: 20_000 });
  await expect(page.getByRole('link', { name: 'Open link' })).toHaveAttribute('href', 'https://badda.org/hello');
});

test('photos become one PDF, in the chosen order', async ({ page }) => {
  await page.goto('/#/t/pdf');
  const one = await picture(page, ['one']), two = await picture(page, ['two']);
  await choose(page, 'Choose photos', [{ name: 'one.png', mimeType: 'image/png', buffer: one }, { name: 'two.png', mimeType: 'image/png', buffer: two }]);
  await page.getByRole('button', { name: 'Move up' }).click();
  await expect(page.locator('.files li').first()).toContainText('two.png');
  await page.getByRole('button', { name: 'Make it' }).click();
  await expect(page.locator('.done')).toBeVisible({ timeout: 25_000 });
  const { name, bytes } = await saved(page);
  expect(name).toBe('two.pdf');
  expect((await PDFDocument.load(bytes)).getPageCount()).toBe(2);
});

test('PDFs are joined, and pages picked', async ({ page }) => {
  await page.goto('/#/t/pdf');
  await page.getByLabel('What to do').selectOption('join');
  await choose(page, 'Choose PDFs', [pdfFile('a.pdf', await makePdf(2)), pdfFile('b.pdf', await makePdf(3))]);
  await page.getByRole('button', { name: 'Make it' }).click();
  await expect(page.locator('.done')).toBeVisible();
  expect((await PDFDocument.load((await saved(page)).bytes)).getPageCount()).toBe(5);

  await page.getByLabel('What to do').selectOption('pick');
  await choose(page, 'Choose a PDF', pdfFile('c.pdf', await makePdf(6)));
  await expect(page.getByText('This PDF has 6 pages.')).toBeVisible({ timeout: 20_000 });
  await page.getByLabel('Pages, such as').fill('7');
  await expect(page.getByRole('button', { name: 'Make it' })).toBeDisabled();
  await page.getByLabel('Pages, such as').fill('4, 1-2');
  await page.getByRole('button', { name: 'Make it' }).click();
  await expect(page.locator('.done')).toBeVisible();
  const picked = await PDFDocument.load((await saved(page)).bytes);
  expect(picked.getPages().map((p) => p.getHeight())).toEqual([504, 501, 502]);
});

test('a scanned PDF gets smaller, and pages become photos', async ({ page }) => {
  await page.goto('/#/t/pdf');
  const scan = await PDFDocument.create();
  const noisy = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    [canvas.width, canvas.height] = [1600, 2200];
    const paper = canvas.getContext('2d')!, image = paper.createImageData(1600, 2200);
    for (let i = 0, seed = 7; i < image.data.length; i += 4) {
      seed = (seed * 16807) % 2147483647;
      image.data.fill(215 + (seed % 40), i, i + 3);
      image.data[i + 3] = 255;
    }
    paper.putImageData(image, 0, 0);
    return canvas.toDataURL('image/jpeg', 0.98).split(',')[1]!;
  });
  const photo = await scan.embedJpg(Buffer.from(noisy, 'base64'));
  for (let i = 0; i < 2; i++) scan.addPage([595, 842]).drawImage(photo, { x: 0, y: 0, width: 595, height: 842 });
  const big = Buffer.from(await scan.save());

  await page.getByLabel('What to do').selectOption('shrink');
  await choose(page, 'Choose a PDF', pdfFile('scan.pdf', big));
  await page.getByRole('button', { name: 'Make it' }).click();
  await expect(page.locator('.done')).toBeVisible({ timeout: 40_000 });
  const small = (await saved(page)).bytes;
  expect(small.length).toBeLessThan(big.length / 2);
  expect((await PDFDocument.load(small)).getPages().map((p) => Math.round(p.getWidth()))).toEqual([595, 595]);

  await page.getByLabel('What to do').selectOption('images');
  await choose(page, 'Choose a PDF', pdfFile('d.pdf', await makePdf(3)));
  await page.getByLabel('Pages, such as').fill('2-3');
  await page.getByRole('button', { name: 'Make it' }).click();
  await expect(page.locator('.done li')).toHaveCount(2, { timeout: 20_000 });
  const { name, bytes } = await saved(page, 1);
  expect(name).toBe('d-3.jpg');
  expect([...bytes.subarray(0, 2)]).toEqual([0xff, 0xd8]);
});

test('a broken PDF is explained', async ({ page }) => {
  await page.goto('/#/t/pdf');
  await page.getByLabel('What to do').selectOption('pick');
  await choose(page, 'Choose a PDF', pdfFile('x.pdf', Buffer.from('not a pdf')));
  await expect(page.locator('.line')).toHaveText("I can't open that PDF. It may be damaged.");
});

test('a background is removed, then swapped for a colour', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto('/#/t/cutout');
  // A plain red mug on a pale table: one clear subject.
  const buffer = Buffer.from((await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    [canvas.width, canvas.height] = [900, 700];
    const paper = canvas.getContext('2d')!;
    const wall = paper.createLinearGradient(0, 0, 0, 700);
    wall.addColorStop(0, '#dfe7ec');
    wall.addColorStop(1, '#b9c4c9');
    paper.fillStyle = wall;
    paper.fillRect(0, 0, 900, 700);
    paper.lineWidth = 34;
    paper.strokeStyle = '#a3231c';
    paper.beginPath();
    paper.ellipse(610, 370, 70, 95, 0, 0, 7);
    paper.stroke();
    const mug = paper.createLinearGradient(300, 0, 600, 0);
    mug.addColorStop(0, '#c9342a');
    mug.addColorStop(1, '#8c1a14');
    paper.fillStyle = mug;
    paper.beginPath();
    paper.roundRect(310, 200, 290, 340, 40);
    paper.fill();
    return canvas.toDataURL('image/png');
  })).split(',')[1]!, 'base64');
  await choose(page, 'Choose a photo', { name: 'mug.png', mimeType: 'image/png', buffer });
  await expect(page.locator('.photo img')).toBeVisible({ timeout: 90_000 });
  await expect(page.locator('.mascot')).toHaveAttribute('data-mood', 'done');
  const dots = () => page.locator('.photo img').evaluate(async (img: HTMLImageElement) => {
    await img.decode();
    const canvas = document.createElement('canvas');
    [canvas.width, canvas.height] = [img.naturalWidth, img.naturalHeight];
    const paper = canvas.getContext('2d')!;
    paper.drawImage(img, 0, 0);
    return [[20, 20], [880, 680], [450, 370]].map(([x, y]) => [...paper.getImageData(x!, y!, 1, 1).data]);
  });
  const [corner, other, middle] = await dots();
  expect(corner![3]).toBeLessThan(20);
  expect(other![3]).toBeLessThan(20);
  expect(middle![3]).toBeGreaterThan(235);

  // The brush takes away what the model kept, and brings it back.
  await page.getByRole('button', { name: 'Erase' }).click();
  const paint = (await page.locator('.paint').boundingBox())!, rub = async () => { await page.mouse.move(paint.x + paint.width * 0.48, paint.y + paint.height * 0.53); await page.mouse.down(); await page.mouse.move(paint.x + paint.width * 0.52, paint.y + paint.height * 0.53, { steps: 4 }); await page.mouse.up(); };
  const show = async () => page.locator('.shapes [aria-pressed=true]').click();
  await rub();
  await show();
  await expect.poll(async () => (await dots())[2]![3]).toBeLessThan(20);
  await page.getByRole('button', { name: 'Bring back' }).click();
  await rub();
  await show();
  await expect.poll(async () => (await dots())[2]![3]).toBeGreaterThan(235);

  await page.getByLabel('New background').selectOption('white');
  await expect.poll(async () => (await dots())[0]!.every((v) => v > 245)).toBe(true);
  const saving = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Save photo' }).click();
  expect((await saving).suggestedFilename()).toBe('mug-cutout.jpg');
});

test('text reading works offline after its first use', async ({ page, context, browserName }) => {
  test.skip(browserName !== 'chromium', 'Playwright can only take service workers offline in Chromium');
  test.setTimeout(120_000);
  await page.goto('/');
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  const read = async (word: string) => {
    await page.goto('/#/t/read-text');
    const buffer = await picture(page, [word, word]);
    await choose(page, 'Choose a photo', { name: 'a.png', mimeType: 'image/png', buffer });
    await expect(page.locator('textarea')).toHaveValue(new RegExp(word), { timeout: 90_000 });
  };
  await read('Kathmandu');
  await context.setOffline(true);
  await page.reload();
  await read('Pokhara');
});

test('without internet, a tool that was never used says so', async ({ page, context, browserName }) => {
  test.skip(browserName !== 'chromium', 'Playwright can only take service workers offline in Chromium');
  await page.goto('/');
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await context.setOffline(true);
  await page.goto('/#/t/read-text');
  await choose(page, 'Choose a photo', { name: 'a.png', mimeType: 'image/png', buffer: await picture(page, ['hello']) });
  await expect(page.locator('.mascot')).toHaveAttribute('data-mood', 'offline', { timeout: 30_000 });
});
