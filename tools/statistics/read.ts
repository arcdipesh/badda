import { plainDigits } from '@badda/core';

export type Task = 'summary' | 'compare' | 'paired' | 'twoway' | 'repeated' | 'yesno' | 'relation' | 'counts' | 'survey' | 'chance' | 'sample';

const WORDS: [Task, RegExp][] = [
  ['sample', /sample size|kati jana(lai)? sodhne|नमुना/],
  ['survey', /cronbach|alpha|\brii\b|likert|survey|relative importance|सर्वे/],
  ['yesno', /logistic reg|\blogit\b|odds ratio|लजिस्टिक/],
  ['repeated', /repeated[- ]measures?|friedman/],
  ['twoway', /two[- ]?way|2[- ]way|factorial (anova|design)/],
  ['paired', /paired|before (and )?after|wilcoxon/],
  ['compare', /anova|t[- ]?test|mann|kruskal|compare (groups|averages|means)|तुलना/],
  ['relation', /regression|correlation|scatter|pearson|spearman|sambandha|सम्बन्ध/],
  ['counts', /chi[- ]?squared?|χ²|contingency|cross ?tab/],
  ['chance', /normal distribution|binomial|poisson|probability|z[- ]?(score|table)|t[- ]table|sambhavana|सम्भावना/],
  ['summary', /average|\bmean\b|median|\bmode\b|ausat|standard deviation|std ?dev|variance|quartile|histogram|औसत|मध्यिका/],
];
const FILLER = /(?<![\p{L}\p{M}])(oi+|badda|of|the|ko|lai|ma|find|what|is|calculate|nikala|nikal|gara|gar|garde|kati|ho|hunchha|huncha|ta|na|yaar|please|hajur|and|ra|jana|for|people|population|how|many|much|from|को|का|कति|हो|निकाल|गर|हजुर|र)(?![\p{L}\p{M}])/gu;

/** Words that belong to statistics and nothing else Badda does. */
const SURE = /\bvisuali[sz]e\b.*\b(data|dataset|numbers?|csv|survey|results?)\b|anova|regression|correlation|cronbach|\brii\b|likert|chi[- ]?squared?|t[- ]?test|mann[- ]whitney|kruskal|wilcoxon|friedman|repeated[- ]measures?|odds ratio|\blogit\b|median|standard deviation|sample size|binomial|poisson|statistics|तथ्याङ्क|मध्यिका/;
export const isStatistics = (raw: string) => SURE.test(raw.normalize('NFC').toLowerCase());

export const taskOf = (raw: string): Task | undefined => { const text = raw.normalize('NFC').toLowerCase(); return WORDS.find(([, w]) => w.test(text))?.[0]; };

/** "12 15 18 20 ko average" carries its own data; "sample size 1200 jana" its own population. Null for anything else. */
export function readNumbers(raw: string): { task: Task; data?: string; population?: number } | null {
  const task = taskOf(raw);
  if (task !== 'summary' && task !== 'sample') return null;
  let text = plainDigits(raw.normalize('NFC').toLowerCase());
  for (const [, w] of WORDS) text = text.replace(new RegExp(w, 'g'), ' ');
  text = text.replace(FILLER, ' ').replace(/[?:=()]/g, ' ').trim();
  // "1,200" is one number, "12, 15" are two.
  const list = text.replace(/(\d),(?=\d{3}\b)/g, '$1').split(/[\s,;]+/).filter(Boolean);
  if (!list.length || list.some((w) => !/^-?\d+(\.\d+)?$/.test(w))) return null;
  if (task === 'sample') return list.length === 1 && Number(list[0]) >= 1 ? { task, population: Number(list[0]) } : null;
  return list.length > 1 ? { task, data: list.join(' ') } : null;
}
