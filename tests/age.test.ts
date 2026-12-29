import { expect, it } from 'vitest';
import { bsMonthLength } from '@badda/core';
import { toExpression } from '../tools/calculator/read';
import { between } from '../tools/dates/read';

it('counts an age as offices do, in either calendar', () => {
  const bs = (y: number, m: number) => bsMonthLength(y, m) ?? 30, ad = (y: number, m: number) => new Date(y, m, 0).getDate();
  const day = (year: number, month: number, d: number) => ({ year, month, day: d });
  expect(between(day(2055, 3, 12), day(2083, 9, 14), bs)).toEqual({ years: 28, months: 6, days: 2 });
  expect(between(day(2000, 2, 29), day(2026, 2, 28), ad)).toEqual({ years: 25, months: 11, days: 30 });
  expect(between(day(1999, 12, 31), day(2026, 1, 1), ad)).toEqual({ years: 26, months: 0, days: 1 });
  expect(between(day(2026, 1, 31), day(2026, 3, 1), ad)).toEqual({ years: 0, months: 1, days: 1 });
  expect(between(day(2027, 1, 1), day(2026, 1, 1), ad)).toBeNull();
});
it('knows VAT', () => {
  expect(['45000 ko 13% vat', '5000 ma vat jod', '5000 ko vat', '1200 ma 13% vat jod'].map((s) => toExpression(s, true))).toEqual(['45000 * 13%', '5000 + 13%', '5000 * 13%', '1200 + 13%']);
  expect(toExpression('vat registration', true)).toBeNull();
});
