import { adToBs, tithiOf, type CalendarDate, type Lang, type Localized } from '@badda/core';

const NAMES: Localized[] = [
  { en: 'Pratipada', ne: 'प्रतिपदा' }, { en: 'Dwitiya', ne: 'द्वितीया' }, { en: 'Tritiya', ne: 'तृतीया' }, { en: 'Chaturthi', ne: 'चतुर्थी' }, { en: 'Panchami', ne: 'पञ्चमी' },
  { en: 'Shashthi', ne: 'षष्ठी' }, { en: 'Saptami', ne: 'सप्तमी' }, { en: 'Ashtami', ne: 'अष्टमी' }, { en: 'Navami', ne: 'नवमी' }, { en: 'Dashami', ne: 'दशमी' },
  { en: 'Ekadashi', ne: 'एकादशी' }, { en: 'Dwadashi', ne: 'द्वादशी' }, { en: 'Trayodashi', ne: 'त्रयोदशी' }, { en: 'Chaturdashi', ne: 'चतुर्दशी' },
];
const FULL: Localized = { en: 'Purnima (full moon)', ne: 'पूर्णिमा' }, NEW: Localized = { en: 'Aunsi (new moon)', ne: 'औंसी' };
export const tithiName = (n: number): Localized => (n === 15 ? FULL : n === 30 ? NEW : NAMES[(n - 1) % 15]!);
const HALF: [Localized, Localized] = [{ en: 'bright half', ne: 'शुक्ल पक्ष' }, { en: 'dark half', ne: 'कृष्ण पक्ष' }];

/** "Ekadashi, bright half", with the second name on days that are too close to call. */
export function tithiText(ad: CalendarDate, lang: Lang): string {
  const { number, or } = tithiOf(ad);
  const name = tithiName(number)[lang] + (or ? ` ${lang === 'ne' ? 'वा' : 'or'} ${tithiName(or)[lang]}` : '');
  return number === 15 || number === 30 ? name : `${name}, ${HALF[number > 15 ? 1 : 0][lang]}`;
}

const ASK: [number[], RegExp][] = [
  [[15], /purnima|punhi|full moon|पूर्णिमा|पुर्णिमा/], [[30], /aunsi|ausi|amavas|new moon|औंसी|औँसी|औसी/], [[11, 26], /ekadashi|ekadasi|एकादशी/],
  [[8, 23], /ashtami|astami|अष्टमी/], [[4, 19], /chaturthi|चतुर्थी/],
];
/** "ekadashi kahile ho": the next day with that tithi, counting from `today` (AD). */
export function askedTithi(raw: string, today: CalendarDate): CalendarDate | null {
  const text = raw.normalize('NFC').toLowerCase();
  const wanted = ASK.find(([, words]) => words.test(text))?.[0];
  if (!wanted || !/kahile|kaile|next|when|kun (din|gate|bar)|कहिले|कुन (दिन|गते)/.test(text)) return null;
  for (let i = 0; i < 31; i++) {
    const day = new Date(Date.UTC(today.year, today.month - 1, today.day + i));
    const ad = { year: day.getUTCFullYear(), month: day.getUTCMonth() + 1, day: day.getUTCDate() };
    if (wanted.includes(tithiOf(ad).number)) return adToBs(ad) ?? null;
  }
  return null;
}
