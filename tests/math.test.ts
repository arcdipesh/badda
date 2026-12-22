import { describe, expect, it } from 'vitest';
import { HOLIDAYS, askedHoliday } from '../tools/dates/holidays';
import {
  EngineHost, adToBs, bsMonthLength, bsToAd, convertMeasure, groupDigits, weekday, type EngineConfig,
} from '@badda/core';
import { adapters, engineConfig } from '@badda/engines';
import { phone } from './helpers';

// The slot test kit: every arithmetic engine has to give these exact answers.
for (const engine of adapters.filter((a) => a.slot === 'arithmetic')) {
  const config: EngineConfig = { ...engineConfig, arithmetic: { default: engine.info.id, fallback: [] } };
  const host = new EngineHost(adapters, config, phone);
  const work = async (expression: string) => (await host.run('arithmetic', { expression })).value;

  describe(`arithmetic engine "${engine.info.id}"`, () => {
    it.each([
      ['0.1+0.2', '0.3'], ['2+3*4', '14'], ['(2+3)*4', '20'], ['10-3-2', '5'], ['100/4/5', '5'], ['-3^2', '-9'], ['(-3)^2', '9'],
      ['2^3^2', '512'], ['2^-2', '0.25'], ['1200*13%', '156'], ['1200+13%', '1356'], ['1200-10%', '1080'], ['13%*1200', '156'],
      ['50%', '0.5'], ['100+50*10%', '105'], ['5!', '120'], ['sqrt 144', '12'], ['sqrt(0.25)', '0.5'], ['9^0.5', '3'],
      ['99999999999999999999+1', '100000000000000000000'], ['1/3*3', '1'], ['0*5', '0'], ['5- -3', '8'], ['.5+.5', '1'], ['(0-1)^2000001', '-1'],
    ])('%s = %s', async (sum, decimal) => {
      expect(await work(sum)).toMatchObject({ ok: true, decimal, exact: true });
    });
    it.each([['1/3', '0.333333333333', '1/3'], ['2/3', '0.666666666667', '2/3'], ['sqrt 2', '1.414213562373', undefined]])(
      '%s says it is rounded', async (sum, decimal, fraction) => {
        expect(await work(sum)).toEqual({ ok: true, decimal, fraction, exact: false });
      });
    it.each([
      ['5/0', 'divide-by-zero'], ['0^-1', 'divide-by-zero'], ['2+', 'syntax'], ['(2', 'syntax'], ['2 3', 'syntax'], ['', 'syntax'], ['2..3', 'syntax'],
      ['sqrt(-4)', 'no-answer'], ['2^0.3', 'no-answer'], ['9^9^9', 'too-big'], ['5000!', 'too-big'],
    ])('%s has no answer: %s', async (sum, reason) => {
      expect(await work(sum)).toEqual({ ok: false, reason });
    });
  });
}

describe('holidays', () => {
  it.each(Object.entries(HOLIDAYS))('%s: every BS date is the AD date printed beside it', (year, list) => {
    for (const { bs: [month, day], ad, name } of list) {
      const date = bsToAd({ year: Number(year), month, day })!;
      expect(`${date.year}-${String(date.month).padStart(2, '0')}-${String(date.day).padStart(2, '0')}`, name.en).toBe(ad);
    }
  });
  it.each([
    ['dashain kahile ho', '2026-06-01', [2083, 6, 31]], ['दशैं कहिले हो', '2026-10-20', [2083, 7, 3]], ['tihar kun din ho', '2027-02-01', [2083, 7, 22]],
    ['when is holi', '2026-12-22', [2083, 12, 7]], ['lhosar kahile', '2026-12-22', [2083, 9, 15]], ['lhosar kahile', '2027-01-20', [2083, 10, 24]],
    ['dashain ko photo', '2026-06-01', null], ['kahile hola', '2026-06-01', null],
  ] as const)('%s on %s', (raw, today, date) => expect(askedHoliday(raw, today)).toEqual(date && { year: date[0], month: date[1], day: date[2] }));
});

describe('calendar', () => {
  // Known dates from outside the conversion table.
  it.each([
    ['1 Baisakh 2000', [2000, 1, 1], [1943, 4, 14], 3],
    ['Republic declared', [2065, 2, 15], [2008, 5, 28], 3],
    ['Gorkha earthquake', [2072, 1, 12], [2015, 4, 25], 6],
    ['Constitution issued', [2072, 6, 3], [2015, 9, 20], 0],
  ] as const)('%s', (_, [y, m, d], [ay, am, ad], day) => {
    const bs = { year: y, month: m, day: d }, greg = { year: ay, month: am, day: ad };
    expect(bsToAd(bs)).toEqual(greg);
    expect(adToBs(greg)).toEqual(bs);
    expect(weekday(greg)).toBe(day);
  });
  it('goes there and back for every day it knows', () => {
    let previous = 0;
    for (let year = 2000; year <= 2089; year++) {
      for (let month = 1; month <= 12; month++) {
        for (let day = 1; day <= bsMonthLength(year, month)!; day++) {
          const ad = bsToAd({ year, month, day })!;
          expect(adToBs(ad)).toEqual({ year, month, day });
          const time = Date.UTC(ad.year, ad.month - 1, ad.day);
          if (previous) expect(time - previous).toBe(86_400_000);
          previous = time;
        }
      }
    }
  });
  it('refuses dates that do not exist', () => {
    expect(bsToAd({ year: 2081, month: 1, day: 32 })).toBeUndefined();
    expect(bsToAd({ year: 2090, month: 1, day: 1 })).toBeUndefined();
    expect(bsToAd({ year: 2081, month: 13, day: 1 })).toBeUndefined();
    expect(adToBs({ year: 2023, month: 2, day: 29 })).toBeUndefined();
    expect(adToBs({ year: 1943, month: 4, day: 13 })).toBeUndefined();
    expect(adToBs({ year: NaN, month: 1, day: 1 })).toBeUndefined();
  });
});

describe('measures', () => {
  it.each([
    [1, 'dharni', 'kg', 2.3934096], [12, 'pau', 'dharni', 1], [1, 'tola', 'gram', 11.6638], [1, 'pathi', 'litre', 4.54596],
    [8, 'mana', 'pathi', 1], [1, 'muri', 'pathi', 20], [1, 'mile', 'km', 1.609344], [1, 'foot', 'inch', 12],
    [100, 'celsius', 'fahrenheit', 212], [-40, 'fahrenheit', 'celsius', -40],
  ] as const)('%s %s in %s', (n, from, to, answer) => {
    expect(convertMeasure(n, from, to)).toBeCloseTo(answer, 9);
  });
  it('will not turn weight into length', () => {
    expect(convertMeasure(1, 'kg', 'm')).toBeUndefined();
  });
});

it.each([['1234567.5', '12,34,567.5'], ['999', '999'], ['-1000', '-1,000'], ['100000', '1,00,000'], ['0.1234567', '0.1234567']])(
  'groups %s as %s', (plain, grouped) => expect(groupDigits(plain)).toBe(grouped));
