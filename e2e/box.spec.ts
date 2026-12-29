import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { PDFDocument } from 'pdf-lib';

const LETTER = readFileSync('e2e/fixtures/letter-on-table.jpg');
type Given = [name: string, type: string, body: Buffer];
const photo = (name = 'letter.jpg'): Given => [name, 'image/jpeg', LETTER];
/** Hands files to the page the way a mouse or a clipboard does. */
async function give(page: Page, how: 'drop' | 'paste', ...files: Given[]) {
  await page.evaluate(async ({ way, list }) => {
    const data = { types: ['Files'], files: list.map(([name, type, body]) => new File([Uint8Array.from(atob(body), (c) => c.charCodeAt(0))], name, { type })) };
    const send = (name: string, key: string) => {
      // Firefox empties made-up events, so this one carries its own data.
      const event = new Event(name, { bubbles: true, cancelable: true });
      Object.defineProperty(event, key, { value: data });
      dispatchEvent(event);
      return event.defaultPrevented;
    };
    // The page is ready once it catches files. On a slow computer that is a moment after it shows.
    for (let i = 0; i < 40 && !send('dragenter', 'dataTransfer'); i++) await new Promise((r) => setTimeout(r, 50));
    send('dragleave', 'dataTransfer');
    if (way === 'paste') return send('paste', 'clipboardData');
    for (const step of ['dragenter', 'dragover', 'drop']) if (!send(step, 'dataTransfer')) throw new Error(`${step} was not taken, so the browser would open the file`);
    return true;
  }, { way: how, list: files.map(([n, t, b]): [string, string, string] => [n, t, b.toString('base64')]) });
}
const box = (page: Page) => page.getByRole('textbox', { name: 'Ask Badda' });
const next = (page: Page) => page.getByRole('textbox', { name: 'Next request' });
const say = async (input: ReturnType<typeof box>, words: string) => { await input.fill(words); await input.press('Enter'); };
const line = (page: Page) => page.locator('.line');
const desk = (page: Page) => page.locator('.desk li');
const problems: string[] = [];
test.beforeEach(async ({ page }) => { problems.length = 0; page.on('pageerror', (e) => problems.push(e.message)); await page.goto('/'); });
test.afterEach(async ({ page }) => {
  expect(problems).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});

test('a dropped photo, one sentence, and the result is ready for the next sentence', async ({ page }) => {
  await give(page, 'drop', photo());
  await expect(line(page)).toHaveText('Got it. What shall we do with it?');
  await expect(desk(page)).toHaveText(/letter\.jpg\s*151\sKB/);
  await say(box(page), 'yeslai 60 kb ma jhara');
  await expect(line(page)).toHaveText(/^Done\. 151\sKB is now (5\d|60)\sKB\.$/);
  await expect(page.locator('.asked')).toHaveText('yeslai 60 kb ma jhara');
  await expect(desk(page)).toHaveText(/letter-badda\.jpg/);
  const saving = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Save letter-badda.jpg' }).click();
  expect((await saving).suggestedFilename()).toBe('letter-badda.jpg');
  // The next sentence is about the smaller photo, and nothing needs pressing.
  await say(next(page), 'aba pdf banau');
  await expect(page.locator('.done li')).toHaveText(/letter-badda\.pdf/);
  await expect(desk(page)).toHaveText(/letter-badda\.pdf/);
});

test('attach, paste and remove', async ({ page }) => {
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Add a photo or file' }).click();
  await (await chooser).setFiles([{ name: 'a.jpg', mimeType: 'image/jpeg', buffer: LETTER }]);
  await give(page, 'paste', photo('b.jpg'));
  await expect(desk(page)).toHaveCount(2);
  await expect(page.locator('.chips button')).toHaveText([/scan/i, /PDF/, /board/]);
  await page.getByRole('button', { name: 'Remove a.jpg' }).click();
  await expect(desk(page)).toHaveText(/b\.jpg/);
  await expect(page.locator('.chips button').first()).toHaveText(/scan/);
  await give(page, 'drop', ['song.mp3', 'audio/mpeg', Buffer.from('x')]);
  await expect(line(page)).toHaveText("I can't open that kind. Give me photos, PDF, CSV or text.");
  await expect(desk(page)).toHaveCount(1);
});

test('a file request with no file yet asks for one, then runs', async ({ page }) => {
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Make a PDF' }).click();
  await (await chooser).setFiles([{ name: 'a.jpg', mimeType: 'image/jpeg', buffer: LETTER }, { name: 'b.jpg', mimeType: 'image/jpeg', buffer: LETTER }]);
  await expect(page.locator('.done li')).toHaveText(/a\.pdf/);
});

test('a sentence that is not about the file leaves it alone', async ({ page }) => {
  await give(page, 'drop', photo());
  await say(box(page), '8 aana lai ropani ma');
  await expect(page).toHaveURL(/land-units$/);
  await expect(desk(page)).toHaveText(/letter\.jpg/);
  await say(next(page), 'sano banaideu');
  await expect(page).toHaveURL(/photo$/);
  await expect(page.locator('figure img')).toBeVisible();
});

test('pages named in the sentence come out of a PDF', async ({ page }) => {
  const pdf = await PDFDocument.create();
  for (let i = 0; i < 5; i++) pdf.addPage([200, 200 + i]);
  await give(page, 'drop', ['book.pdf', 'application/pdf', Buffer.from(await pdf.save())]);
  await say(box(page), 'page 2-4 matra nikala');
  await expect(page.locator('.done li')).toHaveText(/book-pages\.pdf/);
  const saving = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Save book-pages.pdf' }).click();
  expect((await PDFDocument.load(readFileSync(await (await saving).path()))).getPageCount()).toBe(3);
});

test('a file dropped on a tool starts there, and a mix no tool takes is explained', async ({ page }) => {
  await page.goto('/#/t/photo');
  await give(page, 'drop', photo());
  await expect(page.locator('figure img')).toBeVisible();
  await page.goto('/#/');
  await give(page, 'drop', ['x.pdf', 'application/pdf', Buffer.from('%PDF-1.4')], ['x.csv', 'text/csv', Buffer.from('a\n1')]);
  await expect(page.locator('.problem')).toContainText('no tool that opens these files together');
});

test('all tools are one press away', async ({ page }) => {
  await expect(page.getByRole('link', { name: 'Land' })).toBeHidden();
  await page.getByText('All tools').click();
  await page.getByRole('link', { name: 'Land' }).click();
  await expect(page).toHaveURL(/land-units$/);
});

test('he answers when he is talked to', async ({ page }) => {
  await say(box(page), 'timi ko hau?');
  await expect(line(page)).toContainText('Badda');
  await expect(page.locator('.picks button')).toHaveCount(0);
  await say(next(page), 'what can you do?');
  await expect(page.locator('.picks button').first()).toBeVisible();
  await say(next(page), '1200 ma 13% jod');
  await expect(page.locator('.answer')).toContainText('1,356');
});

test('the suggestions follow the file, and what was just done to it', async ({ page }) => {
  const chips = page.locator('.chips button'), fresh = async (...files: Given[]) => { await page.goto('/#/history'); await expect(page.getByRole('heading', { name: 'History' })).toBeVisible(); await page.goto('/#/'); await expect(box(page)).toBeVisible(); await give(page, 'drop', ...files); };
  // A tall picture without writing, as from a phone.
  const tall = Buffer.from(await page.evaluate(() => {
    const canvas = document.createElement('canvas'), c = canvas.getContext('2d')!;
    [canvas.width, canvas.height] = [900, 1200];
    const sky = c.createLinearGradient(0, 0, 900, 1200);
    sky.addColorStop(0, '#27578a'); sky.addColorStop(1, '#c78140');
    c.fillStyle = sky; c.fillRect(0, 0, 900, 1200);
    return canvas.toDataURL('image/jpeg', 0.8).split(',')[1]!;
  }), 'base64');
  await fresh(['me.jpg', 'image/jpeg', tall]);
  await expect(chips.first()).toHaveText('Remove background');
  await page.getByRole('button', { name: 'Passport size' }).click();
  await expect(page.locator('.facts dd').first()).toHaveText('413 × 531');
  await expect(line(page)).toHaveText(/^Your photo is ready/);
  await expect(chips.first()).toBeVisible();
  // It is that size now, so it is not offered again. Turning it is, by the same tool.
  await expect(page.getByRole('button', { name: 'Passport size' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Turn it' }).click();
  await expect(page.locator('.facts dd').first()).toHaveText('531 × 413');
  await say(next(page), 'baya ghumau');
  await expect(page.locator('.facts dd').first()).toHaveText('413 × 531');

  await fresh(['IMG_1.heic', 'image/heic', readFileSync('e2e/fixtures/letter-on-table.heic')]);
  await expect(chips.first()).toHaveText(/JPG|scan/);
  await fresh(['marks.csv', 'text/csv', Buffer.from('name,mark\nRam,45\nSita,52\n')]);
  await expect(chips).toHaveText([/Averages/, /board/, /link/]);
  await fresh(['old.txt', 'text/plain', Buffer.from("g]kfnsf] ;+ljwfg cg';f/ ;/sf/n] of] lg0f{o u/]sf] xf] .")]);
  await expect(chips.first()).toHaveText('Preeti to Unicode');
  await fresh(['plan.txt', 'text/plain', Buffer.from('House\n  Land\n  Design\n')]);
  await expect(chips.first()).toHaveText('Put on a board');
});
