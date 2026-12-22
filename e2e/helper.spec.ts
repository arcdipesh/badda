import { expect, test, type Page } from '@playwright/test';

test.use({ serviceWorkers: 'block' });
const PHRASE = 'yo k ho';
/** A stand-in for the server. Returns what was sent to it. */
async function model(page: Page, reply: { tool: string | null } | null) {
  const sent: string[] = [];
  await page.route('**/api/understand', async (route) => {
    sent.push(route.request().postData() ?? '');
    await (reply ? route.fulfill({ json: reply }) : route.fulfill({ status: 503, json: { problem: 'busy' } }));
  });
  return sent;
}
const ask = async (page: Page, text: string) => {
  await page.goto('/#/');
  await page.getByRole('textbox', { name: 'Ask Badda' }).fill(text);
  await page.keyboard.press('Enter');
};
const switchOn = async (page: Page) => { await page.goto('/#/settings'); await page.getByLabel('Ask an AI when Badda does not understand').check(); };

test('off by default, and asked only when Badda is stuck', async ({ page }) => {
  const sent = await model(page, { tool: 'typing' });
  await ask(page, PHRASE);
  await expect(page).toHaveURL(/#\/which$/);
  expect(sent).toEqual([]);
  await switchOn(page);
  await ask(page, '8 aana lai sq ft ma');
  await expect(page).toHaveURL(/#\/t\/land-units$/);
  expect(sent).toEqual([]);
  await ask(page, PHRASE);
  await expect(page).toHaveURL(/#\/t\/typing$/);
  await expect(page.locator('.line')).toHaveText('An AI picked this one. Is it right?');
  expect(sent).toEqual([JSON.stringify({ said: PHRASE })]);
});

test('when the AI has no idea or cannot be reached, the usual buttons appear', async ({ page }) => {
  await switchOn(page);
  for (const reply of [{ tool: null }, { tool: 'rm-rf' }, null]) {
    await page.unrouteAll();
    await model(page, reply);
    await ask(page, PHRASE);
    await expect(page).toHaveURL(/#\/which$/);
    await expect(page.locator('.picks button').first()).toBeVisible();
  }
});
