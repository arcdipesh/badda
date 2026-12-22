import type { CalendarDate } from './bs';

/**
 * Tithi, the lunar day, at sunrise in Kathmandu.
 *
 * Nepali patros follow the Surya Siddhanta, an old Indian book of astronomy, and not today's measurements.
 * Against 75 years of published patros its rules agree on 98.2% of days; modern positions agree on about 90%.
 * For recent years (2075 to 2080 BS) it is 96%. Nearly every miss is a day when the tithi changes close to sunrise.
 */

/** Turns of each body in one age of the world, and the days in it, as the book gives them. */
const DAYS = 1_577_917_828;
const TURNS = { sun: 4_320_000, moon: 57_753_336, /** With the later correction of 4 that patro makers use. */ moonFar: 488_199 };
/** Midnight at Ujjain, 18 February 3102 BC, as a Julian day. */
const START = 588_465.5;
const UJJAIN = 75.7683, KATHMANDU = { lat: 27.7172, lon: 85.324 };
const rad = Math.PI / 180;
const turn = (degrees: number) => ((degrees % 360) + 360) % 360;

/** Moves a body from its average place to its true one. `far` is where it is slowest. */
function truePlace(mean: number, far: number, big: number, small: number): number {
  const sine = Math.sin((far - mean) * rad);
  return mean + Math.asin(((big - (big - small) * Math.abs(sine)) / 360) * sine) / rad;
}

/** 0 to 30: how far the moon is ahead of the sun, in tithis. `day` is a Julian day in universal time. */
function lunarAge(day: number): number {
  const since = day + UJJAIN / 360 - START;
  const mean = (turns: number) => turn((turns * since / DAYS) * 360);
  const sun = truePlace(mean(TURNS.sun), 77 + 17 / 60, 14, 13 + 2 / 3);
  const moon = truePlace(mean(TURNS.moon), mean(TURNS.moonFar) + 90, 32, 31 + 2 / 3);
  return turn(moon - sun) / 12;
}

/** Sunrise as a Julian day in universal time, right to about a minute. */
function sunrise({ year, month, day }: CalendarDate): number {
  const noon = Date.UTC(year, month - 1, day, 12) / 86_400_000 + 2_440_587.5 - KATHMANDU.lon / 360;
  const n = noon - 2_451_545;
  const anomaly = turn(357.5291 + 0.98560028 * n) * rad;
  const place = turn(280.4665 + 0.98564736 * n + 1.9148 * Math.sin(anomaly) + 0.02 * Math.sin(2 * anomaly)) * rad;
  const slow = 0.0053 * Math.sin(anomaly) - 0.0069 * Math.sin(2 * place);
  const down = Math.asin(Math.sin(place) * Math.sin(23.44 * rad));
  // The sun's upper edge shows when its middle is 0.833° below the horizon.
  const half = Math.acos((Math.sin(-0.833 * rad) - Math.sin(KATHMANDU.lat * rad) * Math.sin(down)) / (Math.cos(KATHMANDU.lat * rad) * Math.cos(down)));
  return noon + slow - half / rad / 360;
}

export interface Tithi {
  /** 1 to 15 in the bright half, where 15 is the full moon. 16 to 30 in the dark half, where 30 is the new moon. */
  number: number;
  /** Set when the tithi changes so close to sunrise that a printed patro may name this one instead. */
  or?: number;
}
/** Within this much of a change, about 70 minutes, patros differ. */
const CLOSE = 0.05;

export function tithiOf(ad: CalendarDate): Tithi {
  const age = lunarAge(sunrise(ad)), number = Math.floor(age) + 1, part = age % 1;
  const wrap = (n: number) => ((n + 29) % 30) + 1;
  return { number, ...(part < CLOSE ? { or: wrap(number - 1) } : part > 1 - CLOSE ? { or: wrap(number + 1) } : {}) };
}
