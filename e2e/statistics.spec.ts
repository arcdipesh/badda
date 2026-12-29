import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';

async function ask(page: Page, text: string) {
  await page.getByRole('navigation').getByRole('link', { name: 'Home' }).click();
  await page.getByRole('textbox', { name: 'Ask Badda' }).fill(text);
  await page.keyboard.press('Enter');
}
const task = (page: Page) => page.getByLabel('What to find out');
const fact = (page: Page, name: string) => page.locator('.facts div', { has: page.getByText(name, { exact: true }) }).locator('dd');
/** A box by the exact words above it. */
const box = (page: Page, name: string) => page.locator('.field', { has: page.locator(`span:text-is("${name}")`) }).locator('select, input');
const problems: string[] = [];
test.beforeEach(async ({ page }) => {
  problems.length = 0;
  page.on('pageerror', (e) => problems.push(e.message));
  await page.goto('/');
});
test.afterEach(() => expect(problems).toEqual([]));

test('numbers in the request are described straight away', async ({ page }) => {
  await ask(page, '12 15 18 20 ko average');
  await expect(page.locator('.finding')).toHaveText('The average is 16.25, and the middle value is 16.5.');
  await expect(fact(page, 'Standard deviation')).toHaveText('3.5');
  await expect(page.locator('.chart')).toBeVisible();
});

test('every task gives an answer on the example data', async ({ page }) => {
  await ask(page, 'statistics khola');
  await page.getByRole('button', { name: 'Use example data' }).click();
  await task(page).selectOption('compare');
  await expect(page.locator('.finding')).toContainText('At least one group differs');
  await expect(fact(page, 'F')).toHaveText('12.729');
  await page.getByLabel('Compare by').selectOption('rank');
  await expect(fact(page, 'H')).toBeVisible();
  await task(page).selectOption('relation');
  await expect(page.locator('.finding')).toContainText('It explains 93.6%');
  await page.getByRole('checkbox', { name: 'Workers' }).check();
  await expect(page.locator('.finding')).toContainText('Together these explain');
  await task(page).selectOption('counts');
  await expect(fact(page, 'χ²')).toBeVisible();
  await task(page).selectOption('survey');
  await expect(page.locator('.finding')).toContainText('“Late payment” scores highest (RII 0.867)');
  await expect(page.locator('.finding')).toContainText('α = 0.871');
  await page.getByLabel('Highest score on the scale').fill('3');
  await expect(page.locator('.problem')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});

test('CSV and Excel files open, sheet by sheet', async ({ page }) => {
  await ask(page, 't test garnu cha');
  const open = async (name: string, text: string | Buffer) => {
    const chooser = page.waitForEvent('filechooser');
    await page.getByRole('button', { name: 'Open an Excel or CSV file' }).click();
    await (await chooser).setFiles({ name, mimeType: 'text/csv', buffer: Buffer.from(text) });
  };
  await open('book.xlsx', 'PK\u0003\u0004 not text');
  await expect(page.locator('.problem')).toContainText('could not find a table');
  await open('old.xls', Buffer.from([0xd0, 0xcf, 0x11, 0xe0]));
  await expect(page.locator('.problem')).toContainText('old Excel file');
  await open('survey.xlsx', readFileSync('e2e/fixtures/survey.xlsx'));
  await expect(page.locator('.data textarea')).toHaveValue(/^Name\tRole\tVisited\tScore/);
  // Its groups are too small for a test, which is said in its own place.
  await expect(page.locator('.problem[role=alert]')).toHaveCount(0);
  await page.getByLabel('Sheet').selectOption({ label: 'Before & after' });
  await expect(page.locator('.finding')).toContainText('new is higher than old by 4.4 on average');
  await open('two.csv', 'old,new\n10,14\n12,15\n11,17\n13,16\n9,15\n');
  await expect(page.locator('.finding')).toContainText('new is higher than old by 4.4 on average');
  await expect(fact(page, 't')).toHaveText('−5.047');
  await expect(page.locator('.problem')).toHaveCount(0);
});

test('probability and sample size need no data, and charts answer to the keyboard', async ({ page }) => {
  await ask(page, 'normal distribution probability');
  await expect(page.locator('.answer')).toHaveText('0.975002');
  // Quick changes must never pair a new question with an old answer.
  for (const find of ['between', 'above', 'inverse', 'below', 'inverse', 'between']) await box(page, 'Find').selectOption(find);
  await box(page, 'Find').selectOption('inverse');
  await expect(page.locator('.answer')).toHaveText('1.645');
  await box(page, 'Shape').selectOption('binomial');
  await box(page, 'Find').selectOption('above');
  await box(page, 'Value').fill('8');
  await expect(page.locator('.answer')).toHaveText('0.054688');
  await page.locator('.chart svg').focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('.tip')).toBeVisible();
  await ask(page, 'sample size 1200 jana');
  await expect(page.locator('.finding')).toHaveText('Ask at least 292 people.');
});

test('two groupings, repeated columns and yes-or-no answers', async ({ page }) => {
  await ask(page, 'two way anova');
  await page.getByRole('button', { name: 'Use example data' }).click();
  await expect(page.locator('.finding')).toContainText('Days late differs by City (p < 0.001) and by Over budget (p = 0.004)');
  await expect(page.locator('.chart .line')).toHaveCount(2);
  await expect(page.locator('table').first()).toContainText('City × Over budget');
  await task(page).selectOption('repeated');
  await expect(fact(page, 'F')).toHaveText('14.445');
  await page.getByLabel('Compare by').selectOption('rank');
  await expect(fact(page, 'Friedman χ²')).toBeVisible();
  for (const name of ['Late payment', 'Bad weather']) await page.getByRole('checkbox', { name }).uncheck();
  await expect(page.getByText('This needs data with three columns of numbers.')).toBeVisible();
  await task(page).selectOption('yesno');
  await expect(page.locator('.finding')).toContainText('odds of “Yes” in Over budget are multiplied by 1.211');
  await box(page, 'Which answer counts as yes').selectOption('No');
  await expect(page.locator('.finding')).toContainText('multiplied by 0.825');
  await page.getByLabel('Your data').fill('done\thours\nyes\t9\nyes\t8\nyes\t7\nno\t3\nno\t2\nno\t1');
  await expect(page.locator('.problem')).toContainText('splits yes from no without a single mistake');
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});
