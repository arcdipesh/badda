import { joinNumbers, plainDigits, splitWords, type CleanQuery, type Slots } from '@badda/core';
import { askedHoliday } from './holidays';
import { askedTithi } from './tithi';
import { AD_SPELLINGS, BS_SPELLINGS } from './months';

/**
 * Finds a date in "2081-05-12", "2055 baisakh 3" or "28 Aug 2024".
 * A plain number date is AD up to the year 2043 and BS from 2044; month names always decide.
 */
export function readDate({ raw }: CleanQuery): Slots {
  const found = /(?<!\d)(\d{4})\s*[-/.]\s*(\d{1,2})\s*[-/.]\s*(\d{1,2})(?!\d)/.exec(plainDigits(raw));
  if (found) {
    const [year, month, day] = found.slice(1).map(Number) as [number, number, number];
    return { from: year >= 2044 ? 'bs' : 'ad', year, month, day };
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
  if (!year || !day) return {};
  for (const [from, spellings] of [['bs', BS_SPELLINGS], ['ad', AD_SPELLINGS]] as const) {
    const month = spellings.findIndex((name) => words.some((w) => name.test(w))) + 1;
    if (month) return { from, year, month, day };
  }
  return {};
}
