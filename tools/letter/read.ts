/** What a sentence says about the letter: which one, and what to write in it. */
import { adToBs, bsToAd, plainDigits, type CalendarDate, type Lang } from '@badda/core';
import type { Filled } from './letters';

const LETTER = /(?<![\p{L}\p{M}])(ni[vbw]h?edh?an|nibedhan|निवेदन|application letter|leave application|leave letter|application for leave|formal letter|request letter|cover letter|job application|official letter|letter to (?:the )?(?:ward|bank|school|college|office|principal|manager|cdo))/iu;
const RECOMMEND = /(?<![\p{L}\p{M}])(sifaris|sipharis|sifarish|thega+na+ pramanit|ठेगाना प्रमाणित|सिफारिस|nata pramanit|नाता प्रमाणित)/iu;
/** The first that matches decides, so the narrow ones stand first. */
const KIND: [string, RegExp][] = [
  ['address', /thega+na+ pramanit|ठेगाना प्रमाणित|address (?:verif|certif)/iu],
  ['citizenship-copy', /(nagari[kt]ta|citizenship|नागरिकता).*(copy|pratilipi|harayo|haraye?ko|lost|chya?tiy|प्रतिलिपि|हरा)|(copy|pratilipi|lost|harayeko|प्रतिलिपि).*(nagari[kt]ta|citizenship|नागरिकता)/iu],
  ['citizenship', /nagari[kt]ta|citizenship|नागरिकता/iu],
  ['relationship', /(?<!\p{L})nata(?!\p{L})|relationship|नाता/iu],
  ['residence', /basobas|basai|residen|बसोबास/iu],
  ['electricity', /electric|bijuli|batti|bidhyut|meter|मिटर|बिजुली|विद्युत/iu],
  ['water', /khane ?pani|(?<!\p{L})(?:pani|dhara|water)(?!\p{L})|खानेपानी|धारा/iu],
  ['bank', /bank|atm|cheque|statement|बैंक|बैङ्क/iu],
  ['certificate', /character|charitrik|transfer certificate|transcript|marksheet|चारित्रिक|स्थानान्तरण|लब्धाङ्क/iu],
  ['job', /jagir|\bjob\b|jaagir|naukari|post ko|cover letter|जागिर|नोकरी/iu],
  ['complaint', /(?<!\p{L})(?:bato|sadak|road)(?!\p{L})|dhal|drain|fohor|waste|garbage|gunaso|complaint|बाटो|ढल|फोहोर|गुनासो/iu],
  ['leave', /bida|chhutti|chutti|\bleave\b|बिदा|छुट्टी/iu],
  ['lost', /harayo|haraye?ko|\blost\b|हरा/iu],
];
const REASON: [en: string, ne: string, RegExp][] = [
  ['I am unwell', 'स्वास्थ्य ठीक नभएकोले', /birami|jwaro|joro|sick|unwell|\bill\b|fever|बिरामी|ज्वरो/iu],
  ['of a wedding in my family', 'परिवारमा विवाह परेकोले', /bihe|biha|bibaha|wedding|marriage|बिहे|विवाह/iu],
  ['I have an examination', 'परीक्षा भएकोले', /pariksha|parikshya|exam|परीक्षा/iu],
  ['of work at home', 'घरायसी काम परेकोले', /ghar|home|घर/iu],
];
const COUNT: Record<string, number> = { ek: 1, one: 1, एक: 1, dui: 2, two: 2, दुई: 2, tin: 3, teen: 3, three: 3, तीन: 3, char: 4, four: 4, चार: 4, panch: 5, five: 5, पाँच: 5, hapta: 7, week: 7, हप्ता: 7 };

const two = (n: number) => String(n).padStart(2, '0');
export const showBs = ({ year, month, day }: CalendarDate) => `${year}/${two(month)}/${two(day)}`;
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const showAd = ({ year, month, day }: CalendarDate) => `${day} ${MONTHS[month - 1]} ${year}`;
/** The day after so many days, in both calendars. */
export function dayFrom(now: Date, plus = 0): { bs: string; ad: string } {
  const then = new Date(now.getFullYear(), now.getMonth(), now.getDate() + plus), ad = { year: then.getFullYear(), month: then.getMonth() + 1, day: then.getDate() }, bs = adToBs(ad);
  return { ad: showAd(ad), bs: bs ? showBs(bs) : showAd(ad) };
}

export interface Read { kind?: string; lang?: Lang; filled: Filled }
export function readLetter(raw: string, now: Date): Read {
  const text = plainDigits(raw.normalize('NFC')), filled: Filled = {}, lang: Lang | undefined = /english|angreji|अंग्रेजी/i.test(text) ? 'en' : /nepali|नेपाली(?!\s*नागरिकता)/i.test(text) ? 'ne' : undefined, ne = lang !== 'en';
  const kind = KIND.find(([, words]) => words.test(text))?.[0];
  const days = /(\d{1,3})\s*(?:-\s*)?(?:days?|din|दिन)/iu.exec(text)?.[1] ?? /(?<![\p{L}\p{M}])(\p{L}[\p{L}\p{M}]*)\s+(?:days?|din|दिन|hapta|week|हप्ता)/iu.exec(text)?.[1];
  const n = days && (Number(days) || COUNT[days.toLowerCase()] || (/hapta|week|हप्ता/iu.test(text) ? 7 : 0));
  if (n) filled.days = String(/hapta|week|हप्ता/iu.test(text) && !/din|day|दिन/iu.test(text) ? n * (n === 7 ? 1 : 7) : n);
  if (!kind || kind === 'leave') { const why = REASON.find(([, , words]) => words.test(text)); if (why) filled.reason = why[ne ? 1 : 0]; }
  if (kind === 'citizenship-copy') filled.reason = /chya?t|torn|च्यात/iu.test(text) ? (ne ? 'च्यातिएकोले' : 'it is torn') : /hara|lost|हरा/iu.test(text) ? (ne ? 'हराएकोले' : 'it is lost') : '';
  if (kind === 'certificate') filled.item = /transfer|स्थानान्तरण/iu.test(text) ? (ne ? 'स्थानान्तरण प्रमाणपत्र' : 'transfer certificate') : /transcript|marksheet|लब्धाङ्क/iu.test(text) ? (ne ? 'लब्धाङ्कपत्र' : 'transcript') : ne ? 'चारित्रिक प्रमाणपत्र' : 'character certificate';
  const start = /(?<![\p{L}\p{M}])(aaja|aja|today|आज)(?![\p{L}\p{M}])/iu.test(text) ? 0 : /(?<![\p{L}\p{M}])(bholi|tomorrow|भोलि)(?![\p{L}\p{M}])/iu.test(text) ? 1 : /(?<![\p{L}\p{M}])(parsi|पर्सि)(?![\p{L}\p{M}])/iu.test(text) ? 2 : undefined;
  if (start !== undefined) { const day = dayFrom(now, start); filled.from = ne ? day.bs : day.ad; }
  const date = /(20[4-8]\d)[-/.](\d{1,2})[-/.](\d{1,2})/.exec(text), bs = date && { year: Number(date[1]), month: Number(date[2]), day: Number(date[3]) };
  if (bs && bsToAd(bs)) filled.from = ne ? showBs(bs) : showAd(bsToAd(bs)!);
  // "Mero naam Ram Thapa ho", up to the next clause.
  const name = /(?:mero na+m|my name is|i am called|मेरो नाम)\s+(.+?)(?=\s+(?:ho|hu|हो)(?![\p{L}\p{M}])|[,.।]|\s+(?:and|ani|ra|र)\s|$)/iu.exec(raw)?.[1];
  if (name) filled.name = name.trim().split(/\s+/).slice(0, 4).join(' ');
  // The address tool hands over both addresses: "साविक …, … हाल …, वडा नं. 2, …".
  const both = kind === 'address' && /साविक (.+?) हाल (.+?), वडा नं\. (\d{1,2}), (.+)$/u.exec(text);
  if (both) [filled.old, filled.palika, filled.ward, filled.district] = [both[1]!, both[2]!, both[3]!, both[4]!.trim()];
  const phone = /(?<!\d)(9\d{9})(?!\d)/.exec(text)?.[1];
  if (phone) filled.phone = phone;
  if (!filled.reason) delete filled.reason;
  return { kind, lang, filled };
}
/** "word ma banau", "save as word". Not "change the word", which is about the writing. */
export const asksForWord = (raw: string) => /\bdocx?\b|\b(?:ms|microsoft)[ -]?word\b|\bword\s*(?:file|document|format|version|ma(?:a|i)?|मा)(?![\p{L}\p{M}])|\b(?:in|as|to|for)\s+(?:a\s+)?word\b(?!\s+\p{L})|^\s*word\s*$|वर्ड/iu.test(raw);
export function claimLetter(raw: string): number {
  if (LETTER.test(raw)) return 0.92;
  if (RECOMMEND.test(raw)) return 0.8;
  return 0;
}
