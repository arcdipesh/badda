import { expect, test, type Page } from '@playwright/test';

const problems: string[] = [];
test.beforeEach(({ page }) => { problems.length = 0; page.on('pageerror', (e) => problems.push(e.message)); });
test.afterEach(async ({ page }) => {
  expect(problems).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});
/** Red on the left, blue on the right, 600 by 400. */
async function open(page: Page, words: string) {
  await page.goto('/');
  const body = await page.evaluate(() => {
    const canvas = document.createElement('canvas'), c = canvas.getContext('2d')!;
    [canvas.width, canvas.height] = [600, 400];
    c.fillStyle = '#a02020'; c.fillRect(0, 0, 300, 400);
    c.fillStyle = '#2020a0'; c.fillRect(300, 0, 300, 400);
    return canvas.toDataURL('image/png').split(',')[1]!;
  });
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Add a photo or file' }).click();
  await (await chooser).setFiles({ name: 'two.png', mimeType: 'image/png', buffer: Buffer.from(body, 'base64') });
  await page.getByRole('textbox', { name: 'Ask Badda' }).fill(words);
  await page.keyboard.press('Enter');
}
const say = async (page: Page, words: string) => { const next = page.getByRole('textbox', { name: 'Next request' }); await next.fill(words); await next.press('Enter'); };
const dims = (page: Page) => page.locator('.facts dd').first();
/** Colour of the finished file at a share of its width, half way down. */
const dot = (page: Page, x: number) => page.locator('.photo img').evaluate(async (img: HTMLImageElement, at) => {
  await img.decode();
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [img.naturalWidth, img.naturalHeight];
  const c = canvas.getContext('2d')!;
  c.drawImage(img, 0, 0);
  return [...c.getImageData(Math.floor(at * canvas.width), canvas.height / 2, 1, 1).data].slice(0, 3);
}, x);

test('one sentence after another changes the same photo, and undo takes them back', async ({ page }) => {
  await open(page, 'mirror gara');
  await expect(page.locator('.photo img')).toBeVisible();
  await expect.poll(async () => (await dot(page, 0.1))[2]).toBeGreaterThan(130);
  await say(page, 'black and white banau');
  await expect.poll(async () => new Set(await dot(page, 0.1)).size).toBe(1);
  await expect(page.locator('.asked')).toHaveText('black and white banau');
  await say(page, 'ghumaideu');
  await expect(dims(page)).toHaveText('400 × 600');
  await say(page, 'undo');
  await expect(dims(page)).toHaveText('600 × 400');
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect.poll(async () => (await dot(page, 0.1))[2]).toBeGreaterThan(130);
  await say(page, 'original');
  await expect.poll(async () => (await dot(page, 0.1))[0]).toBe(160);
  // Nothing was changed, so it is the same file and not a new copy.
  await expect(page.locator('.facts')).not.toContainText('jSquash');
});

test('cropping by hand, with the mouse, the keys and a fixed shape', async ({ page }) => {
  await open(page, 'crop gara');
  await expect(page.locator('.line')).toHaveText('Drag the corners to the part you want to keep.');
  const right = page.getByRole('button', { name: 'Bottom right corner' }), box = (await page.locator('.frame').boundingBox())!;
  await page.mouse.move(box.x + box.width, box.y + box.height);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.4, box.y + box.height * 0.5, { steps: 4 });
  await page.mouse.up();
  await expect(dims(page)).toHaveText(/^(239|240|241) × (199|200|201)$/);
  await right.focus();
  await page.keyboard.press('Shift+ArrowRight');
  await expect(dims(page)).toHaveText(/^(269|270|271) × /);
  await page.getByRole('button', { name: 'Square' }).click();
  await expect(dims(page)).toHaveText('400 × 400');
  await page.getByRole('button', { name: 'Passport', exact: true }).click();
  await expect(dims(page)).toHaveText('413 × 531');
  await page.getByRole('button', { name: 'Size', exact: true }).click();
  await expect(page.getByLabel('Width in pixels')).toHaveValue('413');
  await expect(page.locator('.photo img')).toBeVisible();
  // The size is a new request about this result.
  await say(page, 'yeslai 20 kb ma jhara');
  await expect(page.getByLabel('Size limit in KB')).toHaveValue('20');
});

test('sliders change the photo, and one move is one undo', async ({ page }) => {
  await open(page, 'photo edit gara');
  await expect(page.locator('.photo img')).toBeVisible();
  await page.getByRole('slider', { name: 'Colour' }).fill('-100');
  await expect.poll(async () => new Set(await dot(page, 0.9)).size).toBe(1);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect.poll(async () => (await dot(page, 0.9))[2]).toBeGreaterThan(130);
  await expect(page.getByRole('button', { name: 'Undo' })).toBeDisabled();
});

test('the name and the date go on the photo, and stay the size that was asked for', async ({ page }) => {
  await open(page, 'photo ma naam Ram Thapa ra miti 2083-09-14 lekhideu');
  await expect(page.getByLabel('Name on the photo')).toHaveValue('Ram Thapa');
  await expect(page.getByLabel('Date on the photo')).toHaveValue('2083-09-14');
  /** Is the strip there, and has it letters? */
  const strip = () => page.locator('.photo img').evaluate(async (img: HTMLImageElement) => {
    await img.decode();
    const canvas = document.createElement('canvas');
    [canvas.width, canvas.height] = [img.naturalWidth, img.naturalHeight];
    const c = canvas.getContext('2d')!;
    c.drawImage(img, 0, 0);
    const { data } = c.getImageData(0, canvas.height - 40, canvas.width, 38);
    let white = 0, black = 0;
    for (let i = 0; i < data.length; i += 4) { if (data[i]! > 240 && data[i + 2]! > 240) white++; if (data[i]! < 60 && data[i + 2]! < 60) black++; }
    return [white > data.length / 4 * 0.8, black > 60];
  });
  await expect.poll(strip).toEqual([true, true]);
  await expect(dims(page)).toHaveText('600 × 400');
  await page.getByRole('button', { name: 'On the photo' }).click();
  await expect.poll(async () => (await strip())[0]).toBe(false);
  await page.getByLabel('Name on the photo').fill('');
  await page.getByLabel('Date on the photo').fill('');
  await expect.poll(async () => (await dot(page, 0.1))[0]).toBe(160);
  await page.getByRole('button', { name: 'Today, BS' }).click();
  await expect(page.getByLabel('Date on the photo')).toHaveValue(/^20\d\d-\d\d-\d\d$/);
});

test('on a computer nothing stands beside the page, and the way around is at the top', async ({ page, isMobile }) => {
  test.skip(!!isMobile, 'phones keep the tabs at the bottom');
  await page.goto('/');
  const bar = (await page.getByRole('navigation').boundingBox())!, view = page.viewportSize()!;
  expect(bar.width).toBeGreaterThan(view.width - 20);
  expect(bar.y).toBe(0);
  expect(bar.height).toBeLessThan(90);
  const box = (await page.locator('.box form').boundingBox())!;
  expect(Math.abs(box.x + box.width / 2 - view.width / 2)).toBeLessThan(12);
  await page.getByRole('link', { name: 'History' }).click();
  await page.getByRole('link', { name: 'Home' }).click();
  await expect(page.getByRole('textbox', { name: 'Ask Badda' })).toBeVisible();
});
