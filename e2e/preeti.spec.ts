import { expect, test } from '@playwright/test';

test('Preeti becomes Unicode, and Unicode becomes Preeti', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('textbox', { name: 'Ask Badda' }).fill('preeti lai unicode banau');
  await page.keyboard.press('Enter');
  const box = page.getByRole('textbox');
  await box.fill('g]kfn ;/sf/');
  await expect(page.getByRole('heading', { name: 'In Unicode' })).toBeVisible();
  await expect(page.locator('.typed')).toHaveText('नेपाल सरकार');
  await box.fill('नेपाल सरकार');
  await expect(page.getByRole('heading', { name: 'In Preeti' })).toBeVisible();
  await expect(page.locator('.typed')).toHaveText('g]kfn ;/sf/');
});
