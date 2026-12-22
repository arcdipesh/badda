import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-10-10T06:00:00'));
  await page.goto('/#/t/dates');
});

test('shows the BS month with holidays, and a tapped day is converted', async ({ page }) => {
  const calendar = page.locator('.calendar');
  await expect(calendar.getByRole('heading', { level: 2 })).toHaveText('Ashwin 2083 September/October 2026');
  await expect(calendar.locator('[aria-current=date]')).toHaveText('2410');
  await expect(calendar.locator('td button')).toHaveCount(31);
  await expect(calendar.locator('li')).toHaveCount(5);
  await calendar.getByRole('button', { name: /^31 Ashwin/ }).click();
  await expect(page.locator('.answer')).toHaveText('17 October 2026 Saturday');

  await calendar.getByRole('button', { name: 'Next month' }).click();
  await expect(calendar.locator('li').first()).toHaveText('1–6Dashain');
  await calendar.getByRole('button', { name: /^1 Kartik, Sunday, 18 October, .*Dashain$/ }).click();
  await expect(page.locator('.answer')).toHaveText('18 October 2026 Sunday');
});

test('follows the date that is typed, and says when it has no holidays', async ({ page }) => {
  await page.getByLabel('Year').fill('1995');
  await page.locator('.fields select').nth(1).selectOption('4');
  await expect(page.locator('.calendar h2')).toHaveText(/^Chaitra 2051/);
  await expect(page.locator('.calendar')).toContainText('holidays for 2083 only');
  await page.getByLabel('Year').fill('19');
  await expect(page.locator('.problem')).toBeVisible();
  await expect(page.locator('.calendar h2')).toHaveText(/^Chaitra 2051/);
  await page.getByRole('button', { name: 'Show today' }).click();
  await expect(page.locator('.calendar h2')).toHaveText(/^Ashwin 2083/);
});

test('answers when a festival is', async ({ page }) => {
  await page.getByRole('navigation').getByRole('link', { name: 'Home' }).click();
  await page.getByRole('textbox', { name: 'Ask Badda' }).fill('tihar kahile ho');
  await page.keyboard.press('Enter');
  await expect(page.locator('.answer')).toHaveText('8 November 2026 Sunday');
  await expect(page.locator('.calendar li').nth(1)).toHaveText('22–26Tihar');
});
