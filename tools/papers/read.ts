import { plainDigits, type PaperQuery } from '@badda/core';

/** Words that ask for research, and words that show another tool is meant. */
const RESEARCH = /\b(papers?|articles?|journals?|research|literature|nepjol|scholarly?|studies)\b|अनुसन्धान|शोध|जर्नल|रिसर्च/;
const ELSEWHERE = /\b(scan|pdf|photo|kagaj|size|a4|fold|wrap|toilet|exam|question|print)\b/;
const EXTRA = /(?<![\p{L}\p{M}])(oi+|badda|research|papers?|articles?|journals?|literature|review|nepjol|scholarly?|studies|published|find|search|look|show|me|get|give|want|need|some|any|about|regarding|on|for|the|a|an|of|in|by|from|khoja|khoj|khojideu|khojidinus|khojnu|khojdeu|khojna|dekhau|chahiyo|cha|chha|paryo|ko|ka|ki|lai|ma|bare|barema|sambandhi|garera|gareko|bhako|mero|please|hajur|yaar|ta|na|ra|nepalma|nepal|nepali|nepalese|खोज|खोजिदेउ|खोजिदेऊ|खोजिदिनुहोस्|रिसर्च|पेपर|पेपरहरू|गरिएको|भएको|खोज्नुहोस्|अनुसन्धान|शोध|शोधपत्र|जर्नल|लेख|को|का|मा|र|बारे|बारेमा|सम्बन्धी|नेपाल|नेपालको|नेपालमा)(?![\p{L}\p{M}])/gu;

export interface Asked { topic: string; author?: string; since?: number }
/** "2020 pachi ko landslide research paper khoja" → landslide, since 2020. Null when it is not about research. */
export function readAsked(raw: string): Asked | null {
  let text = plainDigits(raw.normalize('NFC').toLowerCase()).replace(/[?!.]+\s*$/, '');
  if (!RESEARCH.test(text) || ELSEWHERE.test(text)) return null;
  const asked: Asked = { topic: '' };
  const since = /\b(?:since|after|from)\s+((?:19|20)\d\d)\b|\b((?:19|20)\d\d)\s*(?:pachi|dekhi|पछि|देखि)/.exec(text);
  if (since) { asked.since = Number(since[1] ?? since[2]); text = text.replace(since[0], ' '); }
  const author = /\b(?:written by|author)\s+([\p{L}\p{M}. ]+)$/u.exec(text);
  if (author) { asked.author = author[1]!.trim(); text = text.replace(author[0], ' '); }
  // "भूकम्पको" is "of earthquakes". Only the last word sheds its ending, so names inside stay whole.
  asked.topic = text.replace(EXTRA, ' ').trim().replace(/(?<=[ऀ-ॿ]{2})(को|का|की|मा)$/, '').replace(/\s+/g, ' ').trim();
  return asked;
}
export const SCOPES: PaperQuery['scope'][] = ['both', 'about', 'by', 'nepjol'];
