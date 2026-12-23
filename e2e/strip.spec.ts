import { expect, test } from '@playwright/test';

test("today's Nepali date and a ticking clock open the calendar", async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-22T10:50:57Z') });
  await page.goto('/');
  const strip = page.locator('.strip');
  await expect(strip).toContainText('7 Poush 2083');
  await expect(strip).toContainText('Tuesday, Trayodashi');
  await expect(strip.locator('.clock b')).toHaveText(/^4:35:5\d$/);
  await page.clock.runFor(10_000);
  await expect(strip.locator('.clock b')).toHaveText(/^4:36:0\d$/);
  // Midnight in Nepal turns the page of the calendar.
  await page.clock.fastForward('07:25:00');
  await expect(strip).toContainText('8 Poush 2083');
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  await strip.click();
  await expect(page).toHaveURL(/#\/t\/dates$/);
});

test('the date is at the top and the box is in the middle of the screen', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.hello .mascot')).toBeVisible();
  // All in one moment, once the letters are there: they move the page a little when they arrive.
  const { strip, form, mascot, height } = await page.evaluate(async () => {
    await document.fonts.ready;
    const [strip, form, mascot] = ['.strip', '.box form', '.hello .mascot'].map((s) => { const { top, bottom } = document.querySelector(s)!.getBoundingClientRect(); return { top, bottom }; });
    return { strip: strip!, form: form!, mascot: mascot!, height: innerHeight };
  });
  expect(strip.top).toBeLessThan(40);
  expect(strip.bottom).toBeLessThanOrEqual(mascot.top);
  const middle = (form.top + form.bottom) / 2 / height;
  expect(middle).toBeGreaterThan(0.38);
  expect(middle).toBeLessThan(0.62);
});

test('language and light or dark are one press away, and are remembered', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/');
  const back = () => page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor);
  const light = await back();
  await page.getByRole('button', { name: 'Switch to dark' }).click();
  expect(await back()).not.toBe(light);
  await page.getByRole('button', { name: 'नेपाली' }).click();
  await expect(page.locator('.line')).toHaveText('नमस्ते! के गरिदिऊँ?');
  await page.reload();
  await expect(page.getByRole('button', { name: 'उज्यालो बनाऊ' })).toBeVisible();
  expect(await back()).not.toBe(light);
  await page.getByRole('button', { name: 'English' }).click();
  // Light by choice stays light on a dark phone, and "same as the device" follows it again.
  await page.getByRole('button', { name: 'Switch to light' }).click();
  await page.emulateMedia({ colorScheme: 'dark' });
  expect(await back()).toBe(light);
  await page.goto('/#/settings');
  await page.getByLabel('Look').selectOption('auto');
  expect(await back()).not.toBe(light);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});
