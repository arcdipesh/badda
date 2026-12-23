/** What someone who prepares for Lok Sewa asks for. */
import type { Topic } from './bank';

const edge = (words: string) => new RegExp(`(?<![\\p{L}\\p{M}])(?:${words})`, 'iu');
const EXAM = edge('lok ?s[ae][wv]a|psc(?![\\p{L}\\p{N}])|kh?arr?idar|na(?:ya[bv]|ib|yeb) ?subb?a|na ?su(?![\\p{L}])|sh?akha adhikrit|section officer|लोक ?सेवा|खरिदार|नायब ?सुब्बा|ना\\.? ?सु(?![\\p{L}\\p{M}])|शाखा अधिकृत');
const TASK = edge('tayari|taiyari|practice|practise|prepar|quiz|mock|model (?:question|exam)|question|prash?na|sodha|sodh|test me|gk(?![\\p{L}])|iq(?![\\p{L}])|mcq|samanya gyan|general knowledge|तयारी|अभ्यास|प्रश्न|सामान्य ज्ञान|बौद्धिक|सोध|जाँच');
/** Other people's work: letters, papers of others, sums that someone wants solved. */
const OTHER = /nibedan|ni[bw]edan|निवेदन|photo|फोटो|\bpdf\b|\bkb\b|scan|research|journal|[=√∫]|\d\s*[+×*/^]\s*\d/iu;
const TOPICS: [Topic, RegExp][] = [
  ['constitution', edge('samb?idhan|sam[bv]idhan|constitution|संविधान')],
  ['maths', edge('ganit|math|hisab ko|गणित|हिसाब')],
  ['reasoning', edge('iq(?![\\p{L}])|reasoning|mental ability|baudd?hik|aptitude|series|बौद्धिक|अभिक्षमता')],
  ['history', edge('itihas|history|sahitya|इतिहास|साहित्य')],
  ['world', edge('antarr?astriya|international|world|bis[hw]+a|अन्तर्राष्ट्रिय|विश्व')],
  ['office', edge('byabasthapan|office management|management|karyalaya|व्यवस्थापन|कार्यालय')],
  ['science', edge('bigyan|science|computer|swasthya|विज्ञान|कम्प्युटर|स्वास्थ्य')],
  ['nepal', edge('bhugol|geography|jilla|district|pradesh|भूगोल|जिल्ला|प्रदेश')],
];
export const topicOf = (raw: string) => TOPICS.find(([, words]) => words.test(raw))?.[0];
export const examOf = (raw: string) => (([
  ['fifth', edge('sansthan|corporation|bank|sangathit|level 5|panchau|संस्थान|सङ्गठित|बैंक|पाँचौँ')], ['fourth', edge('level 4|chautho|चौथो')],
  ['kharidar', edge('kh?arr?idar|खरिदार')], ['nasu', edge('na(?:ya[bv]|ib|yeb) ?subb?a|na ?su(?![\\p{L}])|नायब ?सुब्बा|ना\\.? ?सु(?![\\p{L}\\p{M}])')], ['officer', edge('sh?akha adhikrit|section officer|adhikrit|शाखा अधिकृत|अधिकृत')],
] as [string, RegExp][]).find(([, words]) => words.test(raw))?.[0]);
const FULL = edge('mock|full|pura pariksha|exam (?:dinchu|dinxu|deu|mode)|pariksha (?:dinchu|dinxu|deu|leu)|45 minute|50 (?:ota|wota|question|prasna|prashna)|नमुना परीक्षा|परीक्षा (?:दिन्छु|लेऊ|लेउ)|पूरा परीक्षा|५० प्रश्न');
const DATES = edge('kahile|when|date|form|dark?hast|bigyapan|vacancy|last day|antim|miti|khul|कहिले|मिति|फारम|दरखास्त|विज्ञापन|खुल');
const SYLLABUS = edge('syllabus|pathyakram|pattern|kati (?:marks|number|anka|nambar)|pass marks|full marks|पाठ्यक्रम|उत्तीर्णाङ्क|पूर्णाङ्क');
const MISSED = edge('galti|missed|wrong ones|bigreko|गल्ती|बिग्रेको|छुटेको');

export interface Asked { do: 'home' | 'exam' | 'practice' | 'full' | 'missed'; exam?: string; topic?: Topic; /** Asked about a day, not about the papers. */ dates?: true }
export function readLoksewa(raw: string): Asked {
  const exam = examOf(raw), topic = topicOf(raw), task = TASK.test(raw);
  if (MISSED.test(raw) && (task || topic)) return { do: 'missed' };
  const plain: Asked = { do: exam ? 'exam' : 'home', ...(exam ? { exam } : {}) };
  if (SYLLABUS.test(raw)) return plain;
  if (DATES.test(raw) && !task) return { ...plain, dates: true };
  if (FULL.test(raw)) return { do: 'full' };
  if (task || topic) return { do: 'practice', ...(topic ? { topic } : {}) };
  return plain;
}
export function claimLoksewa(raw: string): number {
  if (OTHER.test(raw)) return 0;
  if (EXAM.test(raw)) return 0.93;
  // Without the name of an exam it has to be a request to be asked something.
  const ask = edge('(?:prash?na|question|quiz|mcq)s? ?(?:haru )?(?:sodha|sodh|deu|gara|ask|practice|khel)|(?:ask|test|quiz) me|(?:gk|iq|general knowledge|samanya gyan|mcq) (?:quiz|question|practice|test|prash?na|sodha|ko)|प्रश्न(?:हरू)? सोध|सामान्य ज्ञान(?:को)? (?:प्रश्न|अभ्यास)').test(raw);
  return ask ? 0.9 : 0;
}

/** "ka", "b", "3", "ग": an answer given in the box. */
export function answerOf(raw: string): number | null {
  const word = raw.trim().toLowerCase().replace(/[.)।]+$/, '').replace(/^(?:answer|uttar|option|उत्तर)\s+/, ''), at = [['a', 'ka', 'क', '1', '१'], ['b', 'kha', 'ख', '2', '२'], ['c', 'ga', 'ग', '3', '३'], ['d', 'gha', 'घ', '4', '४']].findIndex((names) => names.includes(word));
  return at < 0 ? null : at;
}
export const wantsNext = (raw: string) => /^\s*(?:next|arko|aarko|agadi|skip|अर्को|अगाडि)\s*(?:question|prash?na|प्रश्न)?\s*[.।]?\s*$/iu.test(raw);
export const wantsEnd = (raw: string) => /^\s*(?:finish|end|stop|sakiyo|sakyo|banda|sakaun|सकियो|बन्द|सकाऊ)\s*[.।]?\s*$/iu.test(raw);
