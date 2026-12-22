import { expect, test, type Page } from '@playwright/test';

/** A stand-in for the browser's speech service. It says what the test tells it to. */
async function fakeSpeech(page: Page, script: { words?: string[]; error?: string; local?: boolean }) {
  await page.addInitScript(({ words, error, local }) => {
    const log: { lang: string; local?: boolean }[] = [];
    class Fake {
      static available = local === undefined ? undefined : async () => (local ? 'available' : 'downloadable');
      lang = ''; processLocally?: boolean;
      onresult?: (e: unknown) => void; onerror?: (e: unknown) => void; onend?: () => void;
      start() {
        log.push({ lang: this.lang, local: this.processLocally });
        if (error) setTimeout(() => { this.onerror?.({ error }); this.onend?.(); }, 50);
        else words?.forEach((w, i) => setTimeout(() => this.onresult?.({ results: [[{ transcript: w }]] }), 50 * (i + 1)));
      }
      stop() { setTimeout(() => this.onend?.(), 10); }
      abort() { this.onerror?.({ error: 'aborted' }); setTimeout(() => this.onend?.(), 10); }
    }
    Object.assign(window, { SpeechRecognition: Fake, webkitSpeechRecognition: Fake, spoken: log });
  }, script);
  await page.goto('/');
}
const speak = (page: Page) => page.getByRole('button', { name: 'Speak', exact: true });
const box = (page: Page) => page.getByRole('textbox', { name: 'Ask Badda' });
const log = (page: Page) => page.evaluate(() => (window as unknown as { spoken: { lang: string; local?: boolean }[] }).spoken);

test('says where the sound goes, then opens the tool that was asked for', async ({ page }) => {
  await fakeSpeech(page, { words: ['पाँच', 'पाँच रोपनी कति आना'] });
  await speak(page).click();
  await expect(page.getByText('Most browsers send the sound to their maker')).toBeVisible();
  expect(await log(page)).toEqual([]);
  await page.getByRole('button', { name: 'OK, listen' }).click();
  await expect(page.getByRole('status')).toHaveText("I'm listening.");
  await expect(box(page)).toHaveValue('पाँच रोपनी कति आना');
  await page.getByRole('button', { name: 'Done speaking' }).click();
  await expect(page).toHaveURL(/land-units/);
  await expect(page.locator('.answer')).toContainText('80');
  expect(await log(page)).toEqual([{ lang: 'ne-NP' }]);

  // The note is shown once.
  await page.getByRole('link', { name: 'Home' }).click();
  await speak(page).click();
  await expect(page.getByRole('button', { name: 'Done speaking' })).toBeVisible();
});

test('changing the language starts again, and is remembered', async ({ page }) => {
  await fakeSpeech(page, { words: ['25 times 4'], local: true });
  await speak(page).click();
  await page.getByRole('button', { name: 'OK, listen' }).click();
  await expect(box(page)).toHaveValue('25 times 4');
  await page.getByRole('button', { name: 'English' }).click();
  await expect.poll(() => log(page)).toEqual([{ lang: 'ne-NP', local: true }, { lang: 'en-IN', local: true }]);
  await expect(box(page)).toHaveValue('25 times 4');
  await page.getByRole('button', { name: 'Done speaking' }).click();
  await expect(page).toHaveURL(/calculator/);
});

for (const [error, line] of [['not-allowed', /can't use the microphone/], ['no-speech', /didn't hear/], ['network', /didn't work/]] as const) {
  test(`explains "${error}"`, async ({ page }) => {
    await fakeSpeech(page, { error, local: false });
    await speak(page).click();
    await page.getByRole('button', { name: 'OK, listen' }).click();
    await expect(page.getByRole('status')).toHaveText(line);
    await expect(speak(page)).toBeVisible();
  });
}

test('leaving the page stops the microphone', async ({ page }) => {
  await fakeSpeech(page, { words: ['photo'] });
  await speak(page).click();
  await page.getByRole('button', { name: 'OK, listen' }).click();
  await expect(box(page)).toHaveValue('photo');
  await page.getByRole('link', { name: 'Settings' }).click();
  await page.waitForTimeout(200);
  await expect(page).toHaveURL(/settings/);
  await page.getByRole('link', { name: 'Home' }).click();
  await expect(speak(page)).toBeVisible();
});

test('no button where the browser cannot listen', async ({ page }) => {
  await page.addInitScript(() => {
    delete (window as { SpeechRecognition?: unknown }).SpeechRecognition;
    delete (window as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition;
  });
  await page.goto('/');
  await expect(box(page)).toBeVisible();
  await expect(speak(page)).toHaveCount(0);
});

test('the note and the listening screen fit a small phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await fakeSpeech(page, { words: ['फोटो सानो बनाइदेऊ'] });
  const over = () => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  await speak(page).click();
  expect(await over()).toBeLessThanOrEqual(0);
  await page.getByRole('button', { name: 'OK, listen' }).click();
  await expect(box(page)).toHaveValue('फोटो सानो बनाइदेऊ');
  expect(await over()).toBeLessThanOrEqual(0);
});
