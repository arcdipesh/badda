import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';

// In Safari's engine, requests slip past `route` once the offline worker is running, and reach the real catalogues.
test.use({ serviceWorkers: 'block' });

const recorded = JSON.parse(readFileSync('tests/papers/recorded.json', 'utf8'));
const headers = { 'access-control-allow-origin': '*' };
/** Answers for the two catalogues, so that the tests never depend on the internet. */
async function catalogues(page: Page, openalex: number | 'down' = 200, crossref: number | 'down' = 200) {
  const asked: string[] = [];
  await page.context().unrouteAll();
  await page.context().route(/^https:\/\/api\.(openalex|crossref)\.org\//, async (route) => {
    const url = new URL(route.request().url()), alex = url.host === 'api.openalex.org', state = alex ? openalex : crossref, filter = url.searchParams.get('filter') ?? '';
    asked.push(url.href);
    if (state === 'down') return route.abort();
    await route.fulfill({ status: state, headers, json: state !== 200 ? {} : alex ? (filter.includes('NP') ? recorded.by : recorded.about) : filter.includes('10.3126') ? recorded.nepjol : recorded.everything });
  });
  return asked;
}
async function ask(page: Page, text: string) {
  await page.getByRole('navigation').getByRole('link', { name: 'Home' }).click();
  await page.getByRole('textbox', { name: 'Ask Badda' }).fill(text);
  await page.keyboard.press('Enter');
}
const cards = (page: Page) => page.locator('.paper');
const problems: string[] = [];
test.beforeEach(async ({ page }) => {
  problems.length = 0;
  page.on('pageerror', (e) => problems.push(e.message));
  await page.goto('/');
});
test.afterEach(() => expect(problems).toEqual([]));

test('a slang request finds papers, free ones first, and narrows them', async ({ page }) => {
  const asked = await catalogues(page);
  await ask(page, 'oi badda construction delay ko research paper khoja');
  await expect(cards(page)).toHaveCount(10);
  await expect(page.locator('.line')).toContainText('10');
  await expect(cards(page).first()).toContainText('Free to read');
  await expect(cards(page).last()).not.toContainText('Free to read');
  const link = cards(page).filter({ hasText: 'An assessment of construction delay' }).getByRole('link', { name: 'Read free (PDF)' });
  await expect(link).toHaveAttribute('href', /^https:\/\/learning-gate\.com\//);
  await expect(link).toHaveAttribute('rel', /noopener/);
  await page.getByLabel('Only papers I can read free').check();
  await expect(cards(page)).toHaveCount(8);
  await page.getByLabel('Order').selectOption('new');
  await expect(cards(page).first()).toContainText('2025');
  expect(asked).toHaveLength(3);
  expect(asked.every((u) => !u.includes('badda'))).toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});

test('a list survives a reload and saves for Zotero', async ({ page }) => {
  await catalogues(page);
  await ask(page, 'research paper khoja');
  await page.getByRole('button', { name: 'See a saved example' }).click();
  await expect(page.getByText('from 22 December 2026')).toBeVisible();
  for (const i of [0, 1]) await cards(page).nth(i).getByRole('button', { name: 'Save' }).click();
  await page.reload();
  await page.getByRole('button', { name: 'My list (2)' }).click();
  await expect(cards(page)).toHaveCount(2);
  const file = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Save for Zotero or Mendeley' }).click();
  const saved = await file;
  expect(saved.suggestedFilename()).toBe('badda-papers.ris');
  expect(readFileSync(await saved.path(), 'utf8').match(/^TY {2}- /gm)).toHaveLength(2);
  await cards(page).first().getByRole('button', { name: 'Saved' }).click();
  await expect(cards(page)).toHaveCount(1);
});

test('says plainly when a catalogue is busy, silent or out of reach', async ({ page }) => {
  await catalogues(page, 429);
  await ask(page, 'construction delay research');
  await expect(page.getByText('OpenAlex has reached its limit')).toBeVisible({ timeout: 10_000 });
  await expect(cards(page)).toHaveCount(5);
  await catalogues(page, 'down', 'down');
  await page.getByLabel('What are the papers about?').fill('bridges');
  await page.getByRole('button', { name: 'Search papers' }).click();
  await expect(page.locator('.mascot')).toHaveAttribute('data-mood', 'sorry', { timeout: 10_000 });
  await expect(page.getByRole('button', { name: 'See a saved example' })).toBeVisible();
});

test('only the two catalogues can be reached from the app', async ({ page }) => {
  await page.context().route('https://example.com/**', (route) => route.fulfill({ headers, body: 'hello' }));
  expect(await page.evaluate(() => fetch('https://example.com/x').then(() => 'reached', () => 'blocked'))).toBe('blocked');
});
