import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';

/** A noisy photo that is hard to compress, made in the page so no file is needed. */
async function makePhoto(page: Page, width: number, height: number): Promise<Buffer> {
  const url = await page.evaluate(([w, h]) => {
    const canvas = document.createElement('canvas');
    canvas.width = w!;
    canvas.height = h!;
    const paper = canvas.getContext('2d')!;
    const image = paper.createImageData(w!, h!);
    let seed = 7;
    for (let i = 0; i < image.data.length; i += 4) {
      seed = (seed * 16807) % 2147483647;
      const x = (i / 4) % w!, y = Math.floor(i / 4 / w!);
      image.data[i] = (x / w!) * 200 + (seed % 40);
      image.data[i + 1] = (y / h!) * 200 + (seed % 40);
      image.data[i + 2] = 120 + (seed % 60);
      image.data[i + 3] = 255;
    }
    paper.putImageData(image, 0, 0);
    return canvas.toDataURL('image/png');
  }, [width, height]);
  return Buffer.from(url.split(',')[1]!, 'base64');
}

async function ask(page: Page, text: string) {
  const tabs = page.getByRole('navigation');
  await tabs.getByRole('link', { name: 'Home' }).click();
  await page.getByRole('textbox', { name: 'Ask Badda' }).fill(text);
  await page.keyboard.press('Enter');
}

let problems: string[] = [];
test.beforeEach(async ({ page }) => {
  problems = [];
  page.on('pageerror', (e) => problems.push(e.message));
  await page.goto('/');
});
test.afterEach(() => {
  expect(problems).toEqual([]);
});

test('a slang request opens the land tool with the answer', async ({ page }) => {
  await ask(page, 'oi badda 8 aana lai ropani ma badla ta');
  await expect(page.getByRole('heading', { name: 'Land units' })).toBeVisible();
  await expect(page.locator('.answer')).toHaveText('0.5 ropani');
  await expect(page.locator('.line')).toHaveText('La, yo hera.');
  await expect(page.locator('.asked')).toHaveText('oi badda 8 aana lai ropani ma badla ta');
  await expect(page.locator('.mascot')).toHaveAttribute('data-mood', 'explaining');
  await ask(page, '2 ropani 8 aana lai sq ft');
  await expect(page.locator('.answer')).toHaveText('13,690 square feet');
  await page.goBack();
  await expect(page.getByRole('textbox', { name: 'Ask Badda' })).toBeVisible();
  await expect(page.locator('.line')).toHaveText('Namaste! How can I help?');
});

test('a request sent during a page change keeps its values', async ({ page }) => {
  // Two address changes in one breath: their events arrive only after both are done.
  await page.evaluate(() => {
    const box = document.querySelector<HTMLInputElement>('input[type=text]')!;
    box.value = '1 bigha kati kattha';
    box.dispatchEvent(new Event('input', { bubbles: true }));
    location.hash = '#/';
    box.form!.requestSubmit();
  });
  await expect(page.locator('.answer')).toHaveText('20 kattha');
  await expect(page.locator('.asked')).toHaveText('1 bigha kati kattha');
});

test('an unclear request gets buttons, not a guess', async ({ page }) => {
  await ask(page, 'photo of my jagga');
  await expect(page.locator('.picks')).toContainText('Land units');
  await expect(page.locator('.mascot')).toHaveAttribute('data-mood', 'not-sure');
  expect(await page.locator('.picks button').count()).toBeGreaterThan(1);
  await page.locator('.picks').getByRole('button', { name: 'Land units' }).click();
  await expect(page.locator('.answer')).toBeVisible();
});

test('the whole app switches to Nepali and remembers it', async ({ page }) => {
  await page.getByRole('link', { name: 'Settings' }).click();
  await page.getByLabel('Language').selectOption('ne');
  await expect(page.getByRole('heading', { name: 'सेटिङ' })).toBeVisible();
  await page.reload();
  await page.getByRole('link', { name: 'होम' }).click();
  await page.getByText('सबै साधन').click();
  await expect(page.getByRole('link', { name: 'जग्गा' })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'ne');
});

// The image-codec test kit: every engine meets the same limit, and no tool code changes.
for (const [id, name] of [['jsquash', 'jSquash'], ['canvas', 'Browser']] as const) {
  test(`photo compression meets the limit with the ${name} engine`, async ({ page }) => {
    await page.getByRole('link', { name: 'Settings' }).click();
    await page.getByLabel('Photo engine').selectOption(id);
    await ask(page, 'photo compress garde 100kb');
    await expect(page.getByLabel('Size limit in KB')).toHaveValue('100');

    const photo = await makePhoto(page, 1600, 1200);
    expect(photo.length).toBeGreaterThan(300 * 1024);
    const chooser = page.waitForEvent('filechooser');
    await page.getByRole('button', { name: 'Choose a photo' }).click();
    await (await chooser).setFiles({ name: 'ghar.png', mimeType: 'image/png', buffer: photo });

    await expect(page.locator('.photo img')).toBeVisible({ timeout: 25_000 });
    await expect(page.locator('.facts')).toContainText(name);
    const saving = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Save photo' }).click();
    const download = await saving;
    expect(download.suggestedFilename()).toBe('ghar-badda.jpg');
    const bytes = readFileSync(await download.path());
    expect(bytes.length).toBeLessThanOrEqual(100 * 1024);
    expect(bytes.length).toBeGreaterThan(20 * 1024);
    expect([...bytes.subarray(0, 3)]).toEqual([0xff, 0xd8, 0xff]);
  });
}

test('a file that is not a photo is explained', async ({ page }) => {
  await page.goto('/#/t/photo');
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Choose a photo' }).click();
  await (await chooser).setFiles({ name: 'notes.jpg', mimeType: 'image/jpeg', buffer: Buffer.alloc(300 * 1024, 'x') });
  await expect(page.locator('.line')).toHaveText("I can't open that file. Try a JPG, PNG or WebP photo.");
});

test('everything works offline after one visit', async ({ page, context, browserName }) => {
  test.skip(browserName !== 'chromium', 'Playwright can only take service workers offline in Chromium');
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await context.setOffline(true);
  await page.reload();
  await ask(page, '1 bigha kati kattha');
  await expect(page.locator('.answer')).toHaveText('20 kattha');
  await page.goto('/#/t/photo');
  await expect(page.getByRole('button', { name: 'Choose a photo' })).toBeEnabled();
  const photo = await makePhoto(page, 800, 600);
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Choose a photo' }).click();
  await (await chooser).setFiles({ name: 'a.png', mimeType: 'image/png', buffer: photo });
  await page.getByRole('button', { name: 'Size', exact: true }).click();
  await page.getByLabel('Save as').selectOption('image/jpeg');
  await expect(page.locator('.facts')).toContainText('jSquash', { timeout: 25_000 });
});

test('nothing runs off the side of the screen', async ({ page }) => {
  for (const at of ['/#/', '/#/t/land-units', '/#/t/photo', '/#/t/calculator', '/#/t/units', '/#/t/dates', '/#/t/pdf', '/#/t/read-text', '/#/t/typing', '/#/t/preeti', '/#/t/bagh-chal', '/#/t/tin-guti', '/#/t/callbreak', '/#/t/cutout', '/#/t/scan', '/#/t/share', '/#/feedback', '/#/history', '/#/settings']) {
    await page.goto(at);
    await expect(page.getByRole('heading').first()).toBeVisible();
    const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    expect(over, at).toBeLessThanOrEqual(0);
  }
});

test('sums, units and dates answer straight from the box', async ({ page }) => {
  await ask(page, '1 lakh 20 hajar ko 13%');
  await expect(page.locator('.answer')).toHaveText('15,600');
  await ask(page, '10 / 0');
  await expect(page.locator('.problem')).toHaveText('Nothing can be divided by zero.');
  await ask(page, '10 tola kati gram');
  await expect(page.locator('.answer')).toHaveText('116.638 grams');
  await ask(page, '2072-01-12 lai AD ma');
  await expect(page.locator('.answer')).toHaveText('25 April 2015 Saturday');
  await page.getByLabel('Calendar').selectOption('ad');
  await expect(page.locator('.answer')).toHaveText('12 Baisakh 2072 Saturday');
  await page.getByRole('textbox', { name: 'Day' }).fill('31');
  await expect(page.locator('.problem')).toBeVisible();
});

for (const [type, start] of [['png', [0x89, 0x50, 0x4e]], ['webp', [0x52, 0x49, 0x46]]] as const) {
  test(`a photo is resized and saved as ${type}`, async ({ page, browserName }) => {
    await ask(page, `photo 300x400 ${type}`);
    const chooser = page.waitForEvent('filechooser');
    await page.getByRole('button', { name: 'Choose a photo' }).click();
    await (await chooser).setFiles({ name: 'me.png', mimeType: 'image/png', buffer: await makePhoto(page, 900, 700) });
    await expect(page.locator('.facts')).toContainText('300 × 400', { timeout: 25_000 });
    expect(await page.locator('.photo img').evaluate((i: HTMLImageElement) => i.decode().then(() => [i.naturalWidth, i.naturalHeight]))).toEqual([300, 400]);
    const save = page.getByRole('button', { name: 'Save photo' });
    await expect(save).toBeEnabled();
    // Firefox opens a saved WebP in a new tab. Playwright then gets no download event and hangs closing the tab.
    if (browserName === 'firefox' && type === 'webp') return;
    const saving = page.waitForEvent('download');
    await save.click();
    const download = await saving;
    expect(download.suggestedFilename()).toBe(`me-badda.${type}`);
    expect([...readFileSync(await download.path()).subarray(0, 3)]).toEqual(start);
  });
}

test('recent requests come back and can be cleared', async ({ page }) => {
  await ask(page, '3 pathi kati litre');
  await page.getByRole('link', { name: 'History' }).click();
  await page.reload();
  await page.getByRole('button', { name: '3 pathi kati litre' }).click();
  await expect(page.locator('.answer')).toHaveText('13.6379 litres');
  await page.getByRole('link', { name: 'History' }).click();
  await page.getByRole('button', { name: 'Delete history' }).click();
  await expect(page.getByText('Nothing here yet.')).toBeVisible();
});
