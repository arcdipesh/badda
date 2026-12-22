import { expect, test, type Page } from '@playwright/test';

async function ask(page: Page, text: string) {
  await page.getByRole('navigation').getByRole('link', { name: 'Home' }).click();
  await page.getByRole('textbox', { name: 'Ask Badda' }).fill(text);
  await page.keyboard.press('Enter');
}
const answer = (page: Page) => page.locator('.formula .math');
const problems: string[] = [];
test.beforeEach(async ({ page }) => {
  problems.length = 0;
  page.on('pageerror', (e) => problems.push(e.message));
  await page.goto('/');
});
test.afterEach(() => expect(problems).toEqual([]));

test('solves an equation from a slang request, with steps', async ({ page }) => {
  await ask(page, 'oi badda x^2 - 5x + 6 = 0 solve garde');
  await expect(page.getByRole('heading', { name: 'Algebra and calculus' })).toBeVisible();
  await expect(answer(page)).toHaveCount(2);
  await expect(answer(page).first()).toHaveAttribute('data-math', 'x = 2');
  await expect(page.locator('.steps li')).toHaveCount(2);
  await expect(page.locator('.steps')).toContainText('Factorise.');
});

test('draws real fractions, roots and powers', async ({ page }) => {
  await ask(page, 'solve 2x^2 + 3x - 1 = 0');
  await expect(answer(page).first()).toHaveAttribute('data-math', 'x = (-3 - sqrt(17))/4');
  // A fraction is taller than the line of text beside it, so the browser really laid it out.
  const box = await page.locator('.formula mfrac').first().boundingBox();
  const row = await page.locator('.formula mfrac > *').first().boundingBox();
  expect(box!.height).toBeGreaterThan(row!.height * 1.6);
  await expect(page.locator('.formula small').first()).toContainText('−1.780776');
});

test('types with the maths keys and switches the task', async ({ page }) => {
  await ask(page, 'algebra khola');
  const box = page.getByLabel('Equation');
  await box.fill('x');
  await page.getByRole('button', { name: 'x²' }).click();
  await box.pressSequentially(' ');
  await page.getByRole('button', { name: 'sin' }).click();
  await box.pressSequentially('x');
  await expect(box).toHaveValue('x^2 sin x');
  await page.getByLabel('What to do').selectOption('derive');
  await expect(answer(page)).toHaveAttribute('data-math', 'x^2*cos(x) + 2*x*sin(x)');
  await page.getByLabel('What to do').selectOption('integrate');
  await expect(answer(page)).toHaveAttribute('data-math', /\+ C$/);
  await page.getByLabel('From').fill('0');
  await page.getByLabel('To (').fill('pi');
  await expect(answer(page)).toHaveAttribute('data-math', 'pi^2 - 4');
});

test('says so when it cannot, or when there is no answer', async ({ page }) => {
  await ask(page, 'integrate e^(x^2)');
  await expect(page.locator('.problem')).toContainText("can't do this one");
  await ask(page, 'integrate 1/x from 0 to 1');
  await expect(page.locator('.problem')).toContainText('grows without end');
  await ask(page, 'limit 1/x x->0');
  await expect(page.locator('.formula')).toContainText('There is no limit here.');
});

test('long formulas scroll instead of widening the page', async ({ page }) => {
  await page.setViewportSize({ width: 340, height: 700 });
  await ask(page, 'integrate 1/(x^4 - 1) + x^5 e^x');
  await expect(answer(page)).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});
