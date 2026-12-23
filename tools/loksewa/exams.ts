/**
 * The exams, and what is open now. Rules for this file are those of tools/services/services.ts: every entry has a source and a day,
 * and says when the source is not the Commission's own page. Dates that have passed disappear by themselves.
 */
import { bsToAd, type CalendarDate, type Localized } from '@badda/core';
import { both } from './bank';

const DAY = '2026-12-23';
export const STALE = 180;
export interface Paper { name: Localized; marks: number; pass?: number; how: Localized }
export interface Exam {
  id: string; label: Localized; also?: Localized;
  first: Paper[]; main?: Paper[]; last?: Paper[];
  /** What the first paper is about. */
  parts: Localized[];
  notes: Localized[];
  source: { name: Localized; url: string; official: boolean }[];
  checked: string;
}
const p = (name: string, marks: number, pass: number | undefined, how: string): Paper => ({ name: both(name), marks, ...(pass ? { pass } : {}), how: both(how) });
const FIFTY = '50 questions of 2 marks, 45 minutes / २ अङ्कका ५० प्रश्न, ४५ मिनेट', LONG = 'Written answers, 2 hours 30 minutes / लिखित उत्तर, २ घण्टा ३० मिनेट';
const SCREEN = both('The first paper only decides who goes on. Its marks are not added at the end. / पहिलो पत्रले अर्को चरणमा जाने छान्छ मात्र। यसको अङ्क अन्तिममा जोडिँदैन।');
const WRONG = both('A wrong answer costs 20% of the marks of the question. An empty one costs nothing. / गलत उत्तरको त्यही प्रश्नको अङ्कको २०% काटिन्छ। नलेखे काटिँदैन।');
const CALCULATOR = both('No calculator. / क्याल्कुलेटर लैजान पाइँदैन।');
const LAST = [p('Computer skill test / कम्प्युटर सीप परीक्षण', 10, undefined, 'Practical, 15 minutes / प्रयोगात्मक, १५ मिनेट'), p('Interview / अन्तर्वार्ता', 30, undefined, 'Spoken / मौखिक')];

export const EXAMS: Exam[] = [
  {
    id: 'kharidar', label: both('Kharidar / खरिदार'),
    first: [p('General knowledge and basic office skills / सामान्य ज्ञान र आधारभूत कार्यालय सीप', 100, 45, FIFTY)],
    main: [p('Office management / कार्यालय व्यवस्थापन', 100, 40, LONG), p('Job knowledge / कार्य ज्ञान', 100, 40, LONG)], last: LAST,
    parts: ['General knowledge: 30 questions / सामान्य ज्ञान: ३० प्रश्न', 'Basic office skills: 20 questions / आधारभूत कार्यालय सीप: २० प्रश्न'].map(both),
    notes: [SCREEN], source: [{ name: both('CollegeNP, the syllabus of 2081 / CollegeNP, २०८१ को पाठ्यक्रम'), url: 'https://www.collegenp.com/exam/lok-sewa-aayog-kharidar-syllabus-2081', official: false }, { name: both('Dipa Academy'), url: 'https://dipaacademy.com/kharidar', official: false }], checked: DAY,
  },
  {
    id: 'nasu', label: both('Nayab Subba / नायब सुब्बा'),
    first: [p('General knowledge and mental ability / सामान्य ज्ञान र सामान्य बौद्धिक परीक्षण', 100, 45, FIFTY)],
    main: [p('Contemporary studies and public service management / समसामयिक अध्ययन र सार्वजनिक सेवा व्यवस्थापन', 100, 40, LONG), p('A paper for your service group / सेवा समूहसम्बन्धी विषय', 100, 40, LONG)], last: LAST,
    parts: ['General knowledge: 30 questions / सामान्य ज्ञान: ३० प्रश्न', 'Mental ability: 20 questions / बौद्धिक परीक्षण: २० प्रश्न'].map(both),
    notes: [WRONG, SCREEN], source: [{ name: both('CollegeNP, the syllabus of 2081 / CollegeNP, २०८१ को पाठ्यक्रम'), url: 'https://www.collegenp.com/exam/lok-sewa-aayog-nayab-subba-syllabus-2081', official: false }, { name: both('Dipa Academy'), url: 'https://dipaacademy.com/nayab-subba', official: false }], checked: DAY,
  },
  {
    id: 'officer', label: both('Section Officer / शाखा अधिकृत'),
    first: [p('Administrative aptitude / प्रशासनिक अभिरुचि परीक्षण', 100, 45, '100 questions of 1 mark / १ अङ्कका १०० प्रश्न')],
    main: [p('Governance systems / शासन प्रणाली', 100, 40, 'Written answers / लिखित उत्तर'), p('Contemporary issues / समसामयिक विषय', 100, 40, 'Written answers / लिखित उत्तर'), p('A paper for your service group / सेवा समूहसम्बन्धी विषय', 100, 40, 'Written answers / लिखित उत्तर')],
    parts: ['General awareness: 50 questions / सामान्य सचेतना: ५० प्रश्न', 'Aptitude: 30 questions / अभिक्षमता: ३० प्रश्न', 'English: 20 questions / अंग्रेजी: २० प्रश्न'].map(both),
    notes: [SCREEN, both('A computer test, a group test and an interview follow. The foreign service has two more papers. / त्यसपछि कम्प्युटर सीप, सामूहिक परीक्षण र अन्तर्वार्ता हुन्छ। परराष्ट्र सेवामा थप दुई पत्र हुन्छन्।'), both('The scheme was changed in Mangsir 2082, and sources do not agree on the time for the first paper. See the Commission’s notice. / परीक्षा योजना २०८२ मंसिरमा फेरिएको हो, र पहिलो पत्रको समयमा स्रोतहरू मिल्दैनन्। आयोगको सूचना हेर।')],
    source: [{ name: both('Edusanjal'), url: 'https://edusanjal.com/exam/section-officer-loksewa/', official: false }, { name: both('Educate Nepal'), url: 'https://blog.educatenepal.com/2025/12/lok-sewa-exam-syllabus-for-section.html', official: false }], checked: DAY,
  },
  {
    id: 'fifth', label: both('State banks and corporations, level 5 / सङ्गठित संस्था, पाँचौँ तह'), also: both('One exam opens the way to all of them, and the pass is good for one year. / एउटै परीक्षाले सबैको बाटो खोल्छ, र उत्तीर्ण भएको प्रमाण एक वर्ष चल्छ।'),
    first: [p('General studies, public management and basic ability / सामान्य अध्ययन, सार्वजनिक व्यवस्थापन र आधारभूत सक्षमता', 100, 45, FIFTY)],
    parts: ['Geography, population, environment: 10 marks / भूगोल, जनसङ्ख्या, वातावरण: १० अङ्क', 'History, culture, society: 10 / इतिहास, संस्कृति, समाज: १०', 'Economic development of Nepal: 10 / नेपालको आर्थिक विकास: १०', 'Constitution and governance: 10 / संविधान र शासन: १०', 'International affairs: 10 / अन्तर्राष्ट्रिय मामिला: १०', 'Science, health, current affairs: 10 / विज्ञान, स्वास्थ्य, समसामयिक: १०', 'Office and public management: 10 / कार्यालय र सार्वजनिक व्यवस्थापन: १०', 'Public institutions: 10 / सार्वजनिक संस्थान: १०', 'Mathematics: 10 / गणित: १०', 'English 5 and Nepali 5 / अंग्रेजी ५ र नेपाली ५'].map(both),
    notes: [WRONG, CALCULATOR, both('Laws count as they stood three months before the exam. / परीक्षाभन्दा तीन महिनाअघि लागू रहेको कानुनलाई आधार मानिन्छ।')],
    source: [{ name: both('Public Service Commission, syllabus of 19 Magh 2082 / लोक सेवा आयोग, २०८२ माघ १९ को पाठ्यक्रम'), url: 'https://psc.gov.np/site_uploads/files/5th-CB_PE_-Both-2082-10-19.pdf', official: true }], checked: DAY,
  },
  {
    id: 'fourth', label: both('State banks and corporations, level 4 / सङ्गठित संस्था, चौथो तह'),
    first: [p('General awareness, management, mathematics and service / सामान्य सचेतना, व्यवस्थापन, गणित र सेवासम्बन्धी', 100, 45, FIFTY)],
    parts: ['Geography, history, economy, constitution, international affairs, science, office management and mathematics: 10 marks each / भूगोल, इतिहास, अर्थतन्त्र, संविधान, अन्तर्राष्ट्रिय मामिला, विज्ञान, कार्यालय व्यवस्थापन र गणित: दस-दस अङ्क', 'Public enterprises: 20 marks / सार्वजनिक संस्थान: २० अङ्क'].map(both),
    notes: [WRONG], source: [{ name: both('CollegeNP, the syllabus of 2082 / CollegeNP, २०८२ को पाठ्यक्रम'), url: 'https://www.collegenp.com/exam/psc-assistant-4th-level-preliminary-exam-syllabus-for-organized-institutions', official: false }], checked: DAY,
  },
];
export const PLACES = [{ label: both('Notices and syllabuses / सूचना र पाठ्यक्रम'), url: 'https://psc.gov.np/' }, { label: both('Apply for a post / दरखास्त देऊ'), url: 'https://psconline1.psc.gov.np/' }];

/** Something with a date. It is shown up to the end of that day in Nepal, never after. */
export interface Coming { exam: string; what: Localized; bs: CalendarDate; source: { name: string; url: string } }
const NASU = { name: 'Beema Post', url: 'https://www.beemapost.com/2026/12/237818/' };
export const COMING: Coming[] = [
  { exam: 'nasu', what: both('Last day to apply / दरखास्तको अन्तिम दिन'), bs: { year: 2083, month: 9, day: 14 }, source: NASU },
  { exam: 'nasu', what: both('Last day with a double fee / दोब्बर दस्तुरमा अन्तिम दिन'), bs: { year: 2083, month: 9, day: 21 }, source: NASU },
  { exam: 'nasu', what: both('First paper / पहिलो पत्र'), bs: { year: 2083, month: 10, day: 23 }, source: NASU },
  { exam: 'nasu', what: both('Second paper / दोस्रो पत्र'), bs: { year: 2083, month: 12, day: 27 }, source: NASU },
];
/** Whole days from now to the end date, counted in Nepal. */
export function daysTo(bs: CalendarDate, now: Date): number {
  const ad = bsToAd(bs)!, nepal = new Date(now.getTime() + 345 * 60000);
  return Math.round((Date.UTC(ad.year, ad.month - 1, ad.day) - Date.UTC(nepal.getUTCFullYear(), nepal.getUTCMonth(), nepal.getUTCDate())) / 86400000);
}
export const coming = (now: Date) => COMING.filter((c) => daysTo(c.bs, now) >= 0);
export const age = (e: Exam, now: Date) => Math.floor((now.getTime() - Date.parse(e.checked)) / 86400000);
