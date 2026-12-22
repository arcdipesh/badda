import type { Localized } from '@badda/core';

/** Who gets the day off when it is not everyone. */
export type For = 'valley' | 'women' | 'schools' | 'hills' | 'terai' | 'disability' | 'kirat';
export interface Holiday {
  bs: [month: number, day: number];
  /** As printed beside the BS date, so a test can check one against the other. */
  ad: string;
  name: Localized;
  only?: For;
  /** Words people ask with: "dashain kahile". */
  ask?: RegExp;
}
export const ONLY: Record<For, Localized> = {
  valley: { en: 'Kathmandu Valley', ne: 'काठमाडौं उपत्यका' },
  women: { en: 'women', ne: 'महिला' },
  schools: { en: 'schools and colleges', ne: 'शिक्षण संस्था' },
  hills: { en: 'hill and mountain districts', ne: 'पहाडी र हिमाली जिल्ला' },
  terai: { en: 'Terai districts', ne: 'तराईका जिल्ला' },
  disability: { en: 'people with disabilities', ne: 'अपाङ्गता भएका व्यक्ति' },
  kirat: { en: 'Kirat community', ne: 'किरात समुदाय' },
};

const run = (name: Localized, ask: RegExp, days: [[number, number], string][]): Holiday[] => days.map(([bs, ad]) => ({ bs, ad, name, ask }));
const dashain: Localized = { en: 'Dashain', ne: 'दशैं' }, tihar: Localized = { en: 'Tihar', ne: 'तिहार' };

/**
 * Nepal government holidays, from the Ministry of Home Affairs notice in the Nepal Gazette of 18 Falgun 2082.
 * Two published copies agree on each one (see docs/CREDITS.md). Days set by the moon or announced later,
 * such as Eid, are left out. Add a year when its notice comes out.
 */
export const HOLIDAYS: Record<number, Holiday[]> = {
  2083: [
    { bs: [1, 1], ad: '2026-04-14', name: { en: 'New Year', ne: 'नयाँ वर्ष' }, ask: /naya barsa|nayabarsa|new year|नयाँ वर्ष/ },
    { bs: [1, 18], ad: '2026-05-01', name: { en: 'Buddha Jayanti, Ubhauli, Labour Day', ne: 'बुद्ध जयन्ती, उभौली, श्रमिक दिवस' }, ask: /buddha|ubhauli|बुद्ध|उभौली/ },
    { bs: [2, 15], ad: '2026-05-29', name: { en: 'Republic Day', ne: 'गणतन्त्र दिवस' }, ask: /ganatantra|republic day|गणतन्त्र/ },
    { bs: [5, 12], ad: '2026-08-28', name: { en: 'Janai Purnima, Raksha Bandhan', ne: 'जनै पूर्णिमा, रक्षाबन्धन' }, ask: /janai|ra(ksh|kh)[iy]*a? ?bandhan|rakhi|जनै|रक्षाबन्धन/ },
    { bs: [5, 13], ad: '2026-08-29', name: { en: 'Gai Jatra', ne: 'गाईजात्रा' }, only: 'valley', ask: /gai ?jatra|गाईजात्रा/ },
    { bs: [5, 19], ad: '2026-09-04', name: { en: 'Krishna Janmashtami, Gaura', ne: 'कृष्ण जन्माष्टमी, गौरा पर्व' }, ask: /janmas?h?tami|gaura|जन्माष्टमी|गौरा/ },
    { bs: [5, 29], ad: '2026-09-14', name: { en: 'Teej', ne: 'हरितालिका तीज' }, only: 'women', ask: /\bteej\b|\btij\b|तीज/ },
    { bs: [6, 3], ad: '2026-09-19', name: { en: 'Constitution Day', ne: 'संविधान दिवस' }, ask: /sambidhan|constitution day|संविधान/ },
    { bs: [6, 9], ad: '2026-09-25', name: { en: 'Indra Jatra', ne: 'इन्द्रजात्रा' }, only: 'valley', ask: /indra ?jatra|इन्द्रजात्रा/ },
    { bs: [6, 18], ad: '2026-10-04', name: { en: 'Jitiya', ne: 'जितिया पर्व' }, only: 'women', ask: /jitiya|जितिया/ },
    { bs: [6, 25], ad: '2026-10-11', name: { en: 'Ghatasthapana', ne: 'घटस्थापना' }, ask: /ghatasthapana|घटस्थापना/ },
    ...run(dashain, /da(sh|s)[ah]*in|दशैं|दसैं|दशैँ|दसैँ/, [[[6, 31], '2026-10-17'], [[7, 1], '2026-10-18'], [[7, 2], '2026-10-19'], [[7, 3], '2026-10-20'], [[7, 4], '2026-10-21'], [[7, 5], '2026-10-22'], [[7, 6], '2026-10-23']]),
    ...run(tihar, /tihar|laxmi puja|bhai ?tika|deepawali|तिहार|लक्ष्मी पूजा|भाइटीका/, [[[7, 22], '2026-11-08'], [[7, 23], '2026-11-09'], [[7, 24], '2026-11-10'], [[7, 25], '2026-11-11'], [[7, 26], '2026-11-12']]),
    { bs: [7, 25], ad: '2026-11-11', name: { en: 'Falgunanda Jayanti', ne: 'फाल्गुनन्द जयन्ती' }, only: 'kirat' },
    { bs: [7, 29], ad: '2026-11-15', name: { en: 'Chhath', ne: 'छठ पर्व' }, ask: /ch?hath?\b|छठ/ },
    { bs: [8, 17], ad: '2026-12-03', name: { en: 'International Day of Persons with Disabilities', ne: 'अन्तर्राष्ट्रिय अपाङ्गता दिवस' }, only: 'disability' },
    { bs: [9, 9], ad: '2026-12-24', name: { en: 'Udhauli, Yomari Punhi', ne: 'उधौली, योमरी पुन्ही' }, ask: /udhauli|yomari|उधौली|योमरी/ },
    { bs: [9, 10], ad: '2026-12-25', name: { en: 'Christmas', ne: 'क्रिसमस' }, ask: /christmas|x-?mas|क्रिसमस/ },
    { bs: [9, 15], ad: '2026-12-30', name: { en: 'Tamu Lhosar', ne: 'तमु ल्होसार' }, ask: /lh?osh?ar|ल्होसार/ },
    { bs: [9, 27], ad: '2027-01-11', name: { en: 'Prithvi Jayanti', ne: 'पृथ्वी जयन्ती' }, ask: /prith[vw]i|पृथ्वी जयन्ती/ },
    { bs: [10, 1], ad: '2027-01-15', name: { en: 'Maghi, Maghe Sankranti', ne: 'माघी, माघे सङ्क्रान्ति' }, ask: /maghi\b|maghe|माघी|माघे/ },
    { bs: [10, 16], ad: '2027-01-30', name: { en: "Martyrs' Day", ne: 'सहिद दिवस' }, ask: /sahid|shahid|martyr|सहिद|शहीद/ },
    { bs: [10, 24], ad: '2027-02-07', name: { en: 'Sonam Lhosar', ne: 'सोनाम ल्होसार' }, ask: /lh?osh?ar|ल्होसार/ },
    { bs: [10, 28], ad: '2027-02-11', name: { en: 'Basanta Panchami', ne: 'वसन्त पञ्चमी' }, only: 'schools', ask: /basanta|saraswati|वसन्त पञ्चमी|सरस्वती/ },
    { bs: [11, 7], ad: '2027-02-19', name: { en: 'Democracy Day', ne: 'प्रजातन्त्र दिवस' }, ask: /prajatantra|democracy day|प्रजातन्त्र/ },
    { bs: [11, 22], ad: '2027-03-06', name: { en: 'Maha Shivaratri', ne: 'महाशिवरात्रि' }, ask: /s?h?iva? ?ratri|शिवरात्रि/ },
    { bs: [11, 24], ad: '2027-03-08', name: { en: "International Women's Day", ne: 'अन्तर्राष्ट्रिय महिला दिवस' }, only: 'women', ask: /mahila diwas|women'?s day|महिला दिवस/ },
    { bs: [11, 25], ad: '2027-03-09', name: { en: 'Gyalpo Lhosar', ne: 'ग्याल्पो ल्होसार' }, ask: /lh?osh?ar|ल्होसार/ },
    { bs: [12, 7], ad: '2027-03-21', name: { en: 'Holi', ne: 'फागु पूर्णिमा (होली)' }, only: 'hills', ask: /\bholi\b|fagu|होली|फागु/ },
    { bs: [12, 8], ad: '2027-03-22', name: { en: 'Holi', ne: 'फागु पूर्णिमा (होली)' }, only: 'terai', ask: /terai holi|तराई होली/ },
    { bs: [12, 23], ad: '2027-04-06', name: { en: 'Ghode Jatra', ne: 'घोडेजात्रा' }, only: 'valley', ask: /ghode|घोडेजात्रा/ },
  ],
};

/** "dashain kahile ho": the next one, or the last one when this year's is over. `today` is YYYY-MM-DD. */
export function askedHoliday(raw: string, today: string): { year: number; month: number; day: number } | null {
  const text = raw.normalize('NFC').toLowerCase();
  if (!/kahile|kaile|kun (din|gate|bar)|when|date|kati gate|कहिले|कुन (दिन|गते)|कति गते/.test(text)) return null;
  const all = Object.entries(HOLIDAYS).flatMap(([year, list]) => list.filter((h) => h.ask?.test(text)).map((h) => ({ year: Number(year), month: h.bs[0], day: h.bs[1], ad: h.ad, name: h.name.en })));
  // When it is over for this year, show the day it began, not its last day.
  const found = all.find((h) => h.ad >= today) ?? all.find((h) => h.name === all.at(-1)!.name);
  return found ? { year: found.year, month: found.month, day: found.day } : null;
}
