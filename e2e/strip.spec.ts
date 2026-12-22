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
  const [strip, form] = [(await page.locator('.strip').boundingBox())!, (await page.locator('.box form').boundingBox())!], { height } = page.viewportSize()!;
  expect(strip.y).toBeLessThan(40);
  expect(strip.y + strip.height).toBeLessThan((await page.locator('.hello .mascot').boundingBox())!.y);
  const middle = (form.y + form.height / 2) / height;
  expect(middle).toBeGreaterThan(0.38);
  expect(middle).toBeLessThan(0.62);
});
