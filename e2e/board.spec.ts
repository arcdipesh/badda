import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';

const next = (page: Page) => page.getByRole('textbox', { name: 'Next request' });
const line = (page: Page) => page.locator('.line');
const thing = (page: Page, name: string) => page.locator('.thing', { hasText: new RegExp(`^${name}$`) });
const say = async (page: Page, words: string) => { await next(page).fill(words); await next(page).press('Enter'); };
const HOUSE = 'mind map of a new house: land (lalpurja, survey), design, permit';
/** From the home page, in one sentence. */
async function start(page: Page, words = HOUSE) {
  await page.goto('/');
  const box = page.getByRole('textbox', { name: 'Ask Badda' });
  await box.fill(words);
  await box.press('Enter');
  await expect(line(page)).toHaveText(/^Done, \d+ things? on the board\.$/);
  await still(page);
}
/** Waits until nothing glides any more. */
async function still(page: Page) {
  let before = '';
  await expect.poll(async () => { const now = await page.locator('.world').evaluate((w) => w.outerHTML.replace(/class="[^"]*"/g, '')), same = now === before; before = now; return same; }, { intervals: [120] }).toBe(true);
}
const middle = async (page: Page, name: string) => { const r = (await thing(page, name).boundingBox())!; return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; };
async function drag(page: Page, from: { x: number; y: number }, to: { x: number; y: number }) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move((from.x + to.x) / 2, (from.y + to.y) / 2, { steps: 4 });
  await page.mouse.move(to.x, to.y, { steps: 4 });
  await page.mouse.up();
}
const problems: string[] = [];
test.beforeEach(({ page }) => { problems.length = 0; page.on('pageerror', (e) => problems.push(e.message)); });
test.afterEach(async ({ page }) => {
  expect(problems).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});

test('a board is made and changed by talking, and stays when Badda is opened again', async ({ page }) => {
  await start(page);
  await expect(page.locator('.thing')).toHaveCount(6);
  await expect(page.locator('.pipe')).toHaveCount(5);
  await say(page, 'permit needs design');
  await expect(line(page)).toHaveText('Connected.');
  await say(page, 'permit lai rato banau');
  await expect(thing(page, 'permit')).toHaveClass(/rose/);
  await say(page, 'what does permit need?');
  await expect(line(page)).toHaveText('Before permit, these must be done:');
  await expect(page.locator('.telling .names')).toHaveText('design');
  await expect(page.locator('.thing.lit')).toHaveCount(2);
  await say(page, 'make it a flowchart');
  await expect(page.locator('.thing.step')).toHaveCount(6);
  await say(page, 'undo');
  await expect(page.locator('.thing.bubble')).toHaveCount(6);
  await page.reload();
  await expect(line(page)).toHaveText('Here is your board. What next?');
  await expect(page.locator('.thing')).toHaveCount(6);
  await expect(thing(page, 'permit')).toHaveClass(/rose/);
});

test('other tools still hear what is not about the board, and get a picture of it', async ({ page }) => {
  await start(page);
  await say(page, 'aba pdf banau');
  await expect(page.locator('.done li')).toHaveText(/new-house-badda\.pdf|new-house\.pdf/);
  await page.goBack();
  await expect(page.locator('.thing')).toHaveCount(6);
  await say(page, '1200 ma 13% jod');
  await expect(page.locator('.answer')).toContainText('1,356');
});

test('saves a picture and a list', async ({ page }) => {
  await start(page);
  await say(page, 'save as a picture');
  await expect(page.locator('.desk li')).toHaveText(/new-house\.png/);
  const saving = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Save new-house.png' }).click();
  const bytes = readFileSync(await (await saving).path());
  expect([...bytes.subarray(1, 4)].map((c) => String.fromCharCode(c)).join('')).toBe('PNG');
  expect(bytes.readUInt32BE(16)).toBeGreaterThan(600);
  await say(page, 'save as a list');
  const text = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Save board.txt' }).click();
  expect(readFileSync(await (await text).path(), 'utf8')).toBe('- new house\n  - land\n    - lalpurja\n    - survey\n  - design\n  - permit');
});

test('by hand: move, connect, write, delete and take back', async ({ page, isMobile }) => {
  await start(page);
  const was = await middle(page, 'permit');
  await drag(page, was, { x: was.x + 30, y: was.y + 40 });
  const now = await middle(page, 'permit');
  // It follows the finger. Browsers round half pixels differently.
  expect(Math.abs(now.x - was.x - 30)).toBeLessThanOrEqual(1);
  expect(Math.abs(now.y - was.y - 40)).toBeLessThanOrEqual(1);
  // Connect with the button: this one, then that one.
  await page.getByRole('button', { name: 'Connect', exact: true }).click();
  const survey = await middle(page, 'survey');
  await page.mouse.click(survey.x, survey.y);
  await expect(page.locator('.pipe')).toHaveCount(6);
  await page.getByLabel('What the pipe means').selectOption('gives');
  await expect(page.locator('.pipe text')).toHaveText(/gives to/);
  // Tap once to pick, once more to write.
  await thing(page, 'design').click();
  await thing(page, 'design').click();
  await page.locator('.thing textarea').fill('plans');
  await page.keyboard.press('Enter');
  await expect(thing(page, 'plans')).toBeVisible();
  await page.getByRole('button', { name: 'Remove', exact: true }).click();
  await expect(page.locator('.thing')).toHaveCount(5);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.locator('.thing')).toHaveCount(6);
  if (!isMobile) {
    // A new bubble, out of the handle.
    await thing(page, 'lalpurja').click();
    const handle = (await page.locator('.handle:not(.size)').boundingBox())!, area = (await page.locator('.canvas').boundingBox())!;
    await drag(page, { x: handle.x + handle.width / 2, y: handle.y + handle.height / 2 }, { x: area.x + area.width - 60, y: area.y + area.height - 90 });
    await page.locator('.thing textarea').fill('bank');
    await page.keyboard.press('Enter');
    await expect(thing(page, 'bank')).toBeVisible();
    await expect(page.locator('.pipe')).toHaveCount(7);
  }
});

test('a double tap adds a bubble, and leaving it empty takes it away', async ({ page }) => {
  await start(page);
  const area = (await page.locator('.canvas').boundingBox())!, spot = { x: area.x + 40, y: area.y + area.height - 40 };
  await page.mouse.dblclick(spot.x, spot.y);
  await page.locator('.thing textarea').press('Escape');
  await expect(page.locator('.thing')).toHaveCount(6);
  await page.mouse.dblclick(spot.x, spot.y);
  await page.locator('.thing textarea').fill('money');
  await page.locator('.thing textarea').press('Enter');
  await expect(page.locator('.thing')).toHaveCount(7);
});

test('works with the keyboard alone', async ({ page }) => {
  await start(page);
  await thing(page, 'design').focus();
  await expect(thing(page, 'design')).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('c');
  await thing(page, 'permit').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.pipe')).toHaveCount(6);
  await thing(page, 'permit').focus();
  await page.keyboard.press('Delete');
  await expect(page.locator('.thing')).toHaveCount(5);
  await page.keyboard.press('Control+z');
  await expect(page.locator('.thing')).toHaveCount(6);
});

test('files become boards: a table, a list and a photo', async ({ page }) => {
  await page.goto('/#/t/board');
  await expect(line(page)).toHaveText('What is this one about?');
  const give = async (...files: { name: string; mimeType: string; buffer: Buffer }[]) => { const chooser = page.waitForEvent('filechooser'); await page.getByRole('button', { name: 'Add a photo or file' }).click(); await (await chooser).setFiles(files); };
  await give({ name: 'people.csv', mimeType: 'text/csv', buffer: Buffer.from('Name,District\nRana,Kaski\nGurung,Lamjung\nThapa,Kaski\n') });
  await expect(page.locator('.thing.card')).toHaveCount(3);
  await say(page, 'group by district');
  await expect(page.locator('.thing.frame')).toHaveText(['Kaski', 'Lamjung']);
  await give({ name: 'letter.jpg', mimeType: 'image/jpeg', buffer: readFileSync('e2e/fixtures/letter-on-table.jpg') });
  await expect(page.locator('.thing.picture img')).toBeVisible();
  await page.reload();
  await expect(page.locator('.thing.picture img')).toBeVisible();
  await give({ name: 'plan.txt', mimeType: 'text/plain', buffer: Buffer.from('House\n  Land\n  Design\n') });
  await expect(page.locator('.thing.bubble')).toHaveText(['House', 'Land', 'Design']);
  // The first board is still there.
  await page.getByLabel('Your boards').selectOption({ label: 'people' });
  await expect(page.locator('.thing.card')).toHaveCount(3);
  await page.getByText('What this board says').click();
  await page.getByRole('button', { name: 'Delete this board' }).click();
  await page.getByRole('button', { name: 'Press again to delete' }).click();
  await expect(page.locator('.thing.bubble')).toHaveCount(3);
  await expect(page.getByLabel('Your boards').locator('option')).toHaveText(['House']);
});

test('nothing lies over the buttons under the board', async ({ page }) => {
  await start(page);
  const [row, box] = await Promise.all([page.locator('.board-row').first().boundingBox(), page.locator('.box.docked').boundingBox()]);
  expect(row!.y + row!.height).toBeLessThanOrEqual(box!.y + 14);
});
