import { describe, expect, it } from 'vitest';
import { bsToAd, tithiOf } from '@badda/core';
import { askedTithi, tithiText } from '../tools/dates/tithi';

// Festivals of 2083 that belong to a tithi. The days come from the government's notice.
const FESTIVALS: [string, number, number, number][] = [
  ['Buddha Jayanti', 1, 18, 15], ['Janai Purnima', 5, 12, 15], ['Krishna Janmashtami', 5, 19, 23], ['Teej', 5, 29, 3], ['Ghatasthapana', 6, 25, 1],
  ['Phulpati', 6, 31, 7], ['Maha Navami', 7, 3, 9], ['Vijaya Dashami', 7, 4, 10], ['Bhai Tika', 7, 25, 2], ['Chhath', 7, 29, 6], ['Yomari Punhi', 9, 9, 15],
  ['Sonam Lhosar', 10, 24, 1], ['Basanta Panchami', 10, 28, 5],
];
describe('tithi', () => {
  it.each(FESTIVALS)('%s', (_, month, day, tithi) => {
    const { number, or } = tithiOf(bsToAd({ year: 2083, month, day })!);
    expect([number, or]).toContain(tithi);
  });
  it('goes round in order, about 354 days for 12 moons', () => {
    let before = tithiOf({ year: 2026, month: 1, day: 1 }).number, moons = 0;
    for (let i = 1; i <= 354; i++) {
      const d = new Date(Date.UTC(2026, 0, 1 + i));
      const { number } = tithiOf({ year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate() });
      // A day can repeat a tithi or skip one, never more.
      expect((number - before + 30) % 30).toBeLessThanOrEqual(2);
      if (number < before) moons++;
      before = number;
    }
    expect(moons).toBe(12);
  });
  it('answers when the next one is', () => {
    const today = { year: 2026, month: 12, day: 22 };
    expect(askedTithi('ekadashi kahile ho', today)).not.toBeNull();
    expect(askedTithi('purnima kahile', today)).toEqual({ year: 2083, month: 9, day: 9 });
    expect(askedTithi('purnima ko photo', today)).toBeNull();
    expect(tithiText({ year: 2026, month: 12, day: 22 }, 'en')).toMatch(/bright half$/);
  });
});
