import { joinNumbers, plainDigits, splitWords, type CalendarDate, type CleanQuery, type Slots } from '@badda/core';
import { askedHoliday } from './holidays';
import { askedTithi } from './tithi';
import { AD_SPELLINGS, BS_SPELLINGS } from './months';

const AGE = /(?<!\p{L})(umer|umar|age|how old|kati (?:barsa|barsha|varsa)(?: ko)? (?:bha|pug))(?!\p{L})|उमेर|कति वर्ष(?:को)? (?:भ|पुग)/iu;
/**
 * Finds a date in "2081-05-12", "2055 baisakh 3" or "28 Aug 2024".
 * A plain number date is AD up to the year 2043 and BS from 2044; month names always decide.
 */
export function readDate({ raw }: CleanQuery): Slots {
  const found = /(?<!\d)(\d{4})\s*[-/.]\s*(\d{1,2})\s*[-/.]\s*(\d{1,2})(?!\d)/.exec(plainDigits(raw));
  const age = AGE.test(raw) ? { age: 1 } : {};
  if (found) {
    const [year, month, day] = found.slice(1).map(Number) as [number, number, number];
    return { from: year >= 2044 ? 'bs' : 'ad', year, month, day, ...age };
  }
  const now = new Date();
  const holiday = askedHoliday(raw, `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`);
  if (holiday) return { from: 'bs', ...holiday };
  const lunar = askedTithi(raw, { year: now.getFullYear(), month: now.getMonth() + 1, day: now.getDate() });
  if (lunar) return { from: 'bs', ...lunar };
  const words = joinNumbers(splitWords(raw));
  const numbers = words.filter((w) => /^\d+$/.test(w)).map(Number);
  const year = numbers.find((n) => n >= 1000 && n <= 9999);
  const day = numbers.find((n) => n >= 1 && n <= 32);
  if (!year || !day) return age;
  for (const [from, spellings] of [['bs', BS_SPELLINGS], ['ad', AD_SPELLINGS]] as const) {
    const month = spellings.findIndex((name) => words.some((w) => name.test(w))) + 1;
    if (month) return { from, year, month, day, ...age };
  }
  return age;
}

export interface Span { years: number; months: number; days: number }
/** From one day to another, as people count an age: whole years, then months, then days. `length` gives the days of a month. */
export function between(from: CalendarDate, to: CalendarDate, length: (year: number, month: number) => number): Span | null {
  let [years, months, days] = [to.year - from.year, to.month - from.month, to.day - from.day];
  if (days < 0) {
    const [y, m] = to.month === 1 ? [to.year - 1, 12] : [to.year, to.month - 1];
    // Born on the 32nd: a month with fewer days ends sooner.
    days = Math.max(0, length(y, m) - from.day) + to.day;
    months--;
  }
  if (months < 0) { months += 12; years--; }
  return years < 0 ? null : { years, months, days };
}
