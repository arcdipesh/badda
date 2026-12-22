import { BS_EPOCH_UTC, BS_FIRST_YEAR, BS_MONTHS } from './bs-months';

export { BS_FIRST_YEAR };

export interface CalendarDate {
  year: number;
  /** 1 to 12. */
  month: number;
  day: number;
}

const DAY = 86_400_000;
export const BS_LAST_YEAR = BS_FIRST_YEAR + BS_MONTHS.length - 1;

/** Undefined outside the years Badda knows. */
export const bsMonthLength = (year: number, month: number): number | undefined => BS_MONTHS[year - BS_FIRST_YEAR]?.[month - 1];

/** Undefined when the date does not exist or is outside 2000 to 2089 BS. */
export function bsToAd({ year, month, day }: CalendarDate): CalendarDate | undefined {
  const length = bsMonthLength(year, month);
  if (!length || !Number.isInteger(day) || day < 1 || day > length) return undefined;
  let days = day - 1;
  for (let y = BS_FIRST_YEAR; y < year; y++) days += sum(BS_MONTHS[y - BS_FIRST_YEAR]!);
  days += sum(BS_MONTHS[year - BS_FIRST_YEAR]!.slice(0, month - 1));
  const date = new Date(BS_EPOCH_UTC + days * DAY);
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1, day: date.getUTCDate() };
}

export function adToBs({ year, month, day }: CalendarDate): CalendarDate | undefined {
  const time = adTime({ year, month, day });
  if (time === undefined || time < BS_EPOCH_UTC) return undefined;
  let days = Math.round((time - BS_EPOCH_UTC) / DAY);
  for (const [i, months] of BS_MONTHS.entries()) {
    for (const [m, length] of months.entries()) {
      if (days < length) return { year: BS_FIRST_YEAR + i, month: m + 1, day: days + 1 };
      days -= length;
    }
  }
  return undefined;
}

/** 0 is Sunday. */
export function weekday(ad: CalendarDate): number {
  return new Date(adTime(ad)!).getUTCDay();
}

function adTime({ year, month, day }: CalendarDate): number | undefined {
  const time = Date.UTC(year, month - 1, day);
  const date = new Date(time);
  // Date.UTC turns 31 April into 1 May, so check that nothing moved.
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day ? time : undefined;
}

const sum = (list: number[]) => list.reduce((a, b) => a + b, 0);
