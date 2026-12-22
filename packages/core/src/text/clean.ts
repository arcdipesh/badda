import type { CleanQuery, Register } from '../contracts';
import { joinNumbers } from '../numbers';

export interface Lexicon {
  /** canonical word -> every way people write it. Multi-word variants are allowed. */
  words: Record<string, string[]>;
  /** Dropped before matching. */
  fillers: string[];
  casual: string[];
  formal: string[];
}

export type Cleaner = (raw: string) => CleanQuery;

/** Polite verb endings: "ghataidinuhos", "गर्नुहोस्". */
const POLITE = /(nuhos|नुहोस्)$/;
const WORD = /\d+(?:\.\d+)?|[\p{L}\p{M}]+/gu;

/** Lower-case, Devanagari digits to 0-9, "1,00,000" to "100000", "200kb" to "200 kb". */
export function splitWords(raw: string): string[] {
  const text = raw
    .normalize('NFC')
    .toLowerCase()
    .replace(/[०-९]/g, (d) => String(d.charCodeAt(0) - 0x0966))
    .replace(/(\d),(?=\d)/g, '$1')
    .replace(/['’]s\b/g, '');
  return text.match(WORD) ?? [];
}

/** Endings that Nepali joins to a word: "फोटोको", "फोटोलाई". */
const JOINED = /(हरूको|हरूलाई|हरू|हरु|लाई|बाट|सम्म|सँग|द्वारा|को|का|की|मा|ले)$/;
/** "गरिदेऊ", "गरिदिनुहोस्", "गर्नुहोस्", "गर्ने", and "घटाइदेऊ", which is "घटाउ" underneath. */
const VERB: [RegExp, string][] = [
  [/ाइ(देउ|देउन|दे|दिनु|दिनुस्|दिनुहोस्|दिनुहोला)$/, 'ाउ'], [/ि?(देउ|देउन|दिनु|दिनुस्|दिनुहोस्|दिनुहोला)$/, ''],
  [/्?(नुहोस्|नुहोला|नुस्|नु|ने|न)$/, ''],
];

/** The spellings to try for a Devanagari word, plainest last. */
export function* stems(word: string): Generator<string> {
  const short = word.replace(/ऊ/g, 'उ');
  if (short !== word) yield short;
  const noun = short.replace(JOINED, '');
  if (noun !== short && noun.length > 1) yield noun;
  for (const [end, put] of VERB) {
    const verb = short.replace(end, put);
    if (verb !== short && verb.length > 1) yield verb;
  }
}

export function createCleaner(lexicon: Lexicon): Cleaner {
  const single = new Map<string, string>();
  const phrases: [string, string][] = [];
  for (const [canonical, variants] of Object.entries(lexicon.words)) {
    for (const variant of [canonical, ...variants]) {
      const words = splitWords(variant);
      if (words.length === 1) single.set(words[0]!, canonical);
      else phrases.push([` ${words.join(' ')} `, ` ${canonical} `]);
    }
  }
  phrases.sort((a, b) => b[0].length - a[0].length);
  const setOf = (list: string[]) => new Set(list.map((w) => w.normalize('NFC')));
  const fillers = setOf(lexicon.fillers), casual = setOf(lexicon.casual), formal = setOf(lexicon.formal);

  return (raw) => {
    const words = splitWords(raw);
    const register: Register = words.some((w) => formal.has(w) || POLITE.test(w)) ? 'formal'
      : words.some((w) => casual.has(w)) ? 'casual' : 'friendly';
    let line = ` ${words.join(' ')} `;
    for (const [from, to] of phrases) line = line.replaceAll(from, to);
    const known = (w: string) => single.has(w) || fillers.has(w);
    const tokens = joinNumbers(line.trim().split(' ').filter(Boolean))
      .map((w) => (known(w) || !/^[ऀ-ॿ]/.test(w) ? w : [...stems(w)].find(known) ?? w))
      .map((w) => single.get(w) ?? w)
      .filter((w) => !fillers.has(w));
    return { raw, tokens, register };
  };
}
