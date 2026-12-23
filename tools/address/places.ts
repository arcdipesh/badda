/** The old places and today's 753 palikas. places.json is made by scripts/addresses/build.py: see decision 0028. */
import type { Lang } from '@badda/core';
import raw from './places.json';

const data = raw as unknown as {
  districts: [en: string, ne: string][]; today: [en: string, ne: string, province: number][];
  palikas: [en: string, ne: string, type: 0 | 1 | 2 | 3, district: number, wards: number, was?: string, wasNe?: string][];
  old: Record<'district' | 'kind' | 'name' | 'ne' | 'wards', string>;
};
export interface Palika { en: string; ne: string; type: 0 | 1 | 2 | 3; district: number; wards: number; was?: string; wasNe?: string }
/** Ward 0: the palika is sure, its ward is not. */
export interface Now { palika: number; ward: number }
export interface Old {
  id: number; district: number;
  /** v: village, m: municipality, s and c: the larger cities. */
  kind: 'v' | 'm' | 's' | 'c';
  /** In the list of 2011, in that of 2014, or in both. */
  before: boolean; after: boolean;
  names: string[]; ne: string; wards: Map<number, Now[]>;
}
export const DISTRICTS = data.districts, TODAY = data.today;
export const PALIKAS: Palika[] = data.palikas.map(([en, ne, type, district, wards, was, wasNe]) => ({ en, ne, type, district, wards, ...(was ? { was, wasNe } : {}) }));

function wardsOf(text: string): Map<number, Now[]> {
  const map = new Map<number, Now[]>();
  let last = 0;
  for (const run of text.split(';')) {
    const [span, ways] = run.split(':') as [string, string], [from, to = from] = span.split('-').map(Number) as [number, number?];
    const now = ways.split(',').map((way) => { const [a, b] = way.split('.'); if (b !== undefined) last = Number(a); return { palika: last, ward: Number(b ?? a) }; });
    for (let w = from; w <= to; w++) map.set(w, now);
  }
  return map;
}
const column = (name: keyof typeof data.old) => data.old[name].split('\n');
const kinds = column('kind'), names = column('name'), nes = column('ne'), wards = column('wards');
export const OLD: Old[] = column('district').map((d, id) => ({ id, district: Number(d), kind: kinds[id]![0] as Old['kind'], before: kinds[id]!.includes('1'), after: kinds[id]!.includes('4'), names: names[id]!.split('|'), ne: nes[id]!, wards: wardsOf(wards[id]!) }));

/* ---------- One sound for many spellings, in both scripts ---------- */

const LETTERS: Record<string, string> = Object.fromEntries(('क k|ख kh|ग g|घ gh|ङ ng|च ch|छ chh|ज j|झ jh|ञ n|ट t|ठ th|ड d|ढ dh|ण n|त t|थ th|द d|ध dh|न n|प p|फ ph|ब b|भ bh|म m|य y|र r|ल l|व w|श sh|ष sh|स s|ह h|अ a|आ aa|इ i|ई i|उ u|ऊ u|ऋ ri|ए e|ऐ ai|ओ o|औ au'
  + '|ा aa|ि i|ी i|ु u|ू u|ृ ri|े e|ै ai|ो o|ौ au|ं n|ँ n').split('|').map((p) => p.split(' ') as [string, string]));
/**
 * A consonant carries an "a" unless another vowel, a halant or the end of the word follows. Many names drop one of them when
 * they are said, and spelling does not show which: शिवपुरी is Shivapuri, बारपाक is Barpak, विराटनगर is Biratnagar.
 */
type Way = 'all' | 'before-vowel' | 'first';
function word(text: string, way: Way): string {
  const all = [...text];
  let out = '', dropped = false;
  all.forEach((c, i) => {
    const next = all[i + 1] ?? '', after = all[i + 2] ?? '';
    out += LETTERS[c] ?? '';
    if (!/[क-ह]/.test(c) || !next || /[ा-ौ्]/.test(next)) { dropped = false; return; }
    const open = /[क-ह]/.test(next) && (/[ा-ौ]/.test(after) || (way === 'first' && after !== '' && after !== '्'));
    dropped = way !== 'all' && i > 0 && all[i - 1] !== '्' && !dropped && open;
    if (!dropped) out += 'a';
  });
  return out;
}
const roman = (text: string, way: Way) => text.normalize('NFD').replace(/\u093c/g, '').normalize('NFC').replace(/[\u0900-\u097f]+/g, (w) => word(w, way));
/** Shivapuri, Siwapuri and शिवपुरी become the same. Also in scripts/addresses/build.py. */
const SAME: [RegExp, string][] = ([['chh', 'c'], ['ch', 'c'], ['sh', 's'], ['th', 't'], ['dh', 'd'], ['bh', 'b'], ['kh', 'k'], ['gh', 'g'], ['ph', 'p'], ['jh', 'j'], ['ee', 'i'], ['oo', 'u'], ['w', 'b'], ['v', 'b'], ['y', 'i'], ['z', 'j'], ['x', 'ks'], ['f', 'p']] as const).map(([a, b]) => [new RegExp(a, 'g'), b]);
export const sound = (text: string, way: Way = 'all') => SAME.reduce((s, [a, b]) => s.replace(a, b), roman(text, way).toLowerCase().replace(/[^a-z]/g, '')).replace(/(.)\1+/g, '$1');
/** Every way to say it. */
export const sounds = (text: string) => [...new Set((['all', 'before-vowel', 'first'] as const).map((way) => sound(text, way)))];

function distance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j]! + 1, next[j - 1]! + 1, row[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length]!;
}
const alike = (a: string, b: string) => 1 - distance(a, b) / Math.max(a.length, b.length);

/** "Mabe (Pawai)" is known by both names. */
const everyName = (all: string[]) => all.flatMap((n) => (n.includes('(') ? [n, n.replace(/\(.*?\)/g, ''), ...[...n.matchAll(/\((.*?)\)/g)].map((m) => m[1]!)] : [n]));
const index = <T,>(items: T[], names: (item: T) => string[]) => {
  const map = new Map<string, T[]>();
  for (const item of items) for (const s of new Set(everyName(names(item)).flatMap(sounds))) if (s) map.set(s, [...(map.get(s) ?? []), item]);
  return map;
};
let oldBySound: Map<string, Old[]> | undefined, nowBySound: Map<string, number[]> | undefined;
const oldPlaces = () => (oldBySound ??= index(OLD, (o) => [...o.names, o.ne]));
const palikas = () => (nowBySound ??= index(PALIKAS.map((_, i) => i), (i) => [PALIKAS[i]!.en, PALIKAS[i]!.ne, PALIKAS[i]!.was ?? '', PALIKAS[i]!.wasNe ?? '']));
const first = (name: string) => sound(name.split(' (')[0]!);

export interface Found<T> { hits: T[]; /** Nothing has exactly this name: these come close. */ close: boolean }
/** Which places the words name. A district among them narrows it down. */
function search<T>(words: string[], map: Map<string, T[]>, inside: (item: T, district: string) => boolean, districts: string[]): Found<T> {
  // "इमाडोलको", "Imadolko": the ending may belong to the name or not, so both are tried.
  const bare = words.map((w) => w.replace(/(?<=.{3})(?:को|मा|बाट|लाई|ko|ma)$/u, '')), spans: { hits: T[]; from: number; to: number }[] = [];
  const said = words.map((w, i) => districts.find((d) => d === sound(w) || d === sound(bare[i]!)));
  for (let from = 0; from < words.length; from++) for (let to = Math.min(words.length, from + 5); to > from; to--) {
    const start = words.slice(from, to - 1).join(''), hits = [...new Set([words[to - 1]!, bare[to - 1]!].map((end) => sounds(start + end).flatMap((s) => map.get(s) ?? [])).find((h) => h.length))];
    if (hits.length) spans.push({ hits, from, to });
  }
  spans.sort((a, b) => b.to - b.from - (a.to - a.from) || a.from - b.from);
  // A word that is also a district is the place itself only when nothing else is named.
  const span = spans.find((s) => s.to - s.from > 1 || !said[s.from]) ?? spans[0];
  const district = said.find((d, i) => d && !(span && i >= span.from && i < span.to));
  const narrow = (hits: T[]) => { const there = district ? hits.filter((h) => inside(h, district)) : []; return there.length ? there : hits; };
  const rest = words.filter((_, i) => !said[i]);
  // "Thali" inside "Tika Thali" is not what was asked: a name that covers only a part of the words has to be the better guess.
  if (span && (span.to - span.from >= rest.length || said[span.from] !== undefined || rest.length > 3)) return { hits: narrow(span.hits), close: false };
  const wanted = sound(rest.join(''));
  if (wanted.length >= 3) {
    const near = [...map].map(([s, hits]) => ({ hits, score: Math.abs(s.length - wanted.length) > 3 ? 0 : alike(s, wanted) })).filter((n) => n.score >= 0.7).sort((a, b) => b.score - a.score);
    const best = near.filter((n) => n.score >= (near[0]?.score ?? 0) - 0.12).flatMap((n) => n.hits), hits = [...new Set(best)];
    const there = district ? hits.filter((h) => inside(h, district)) : hits;
    // "Thimi" is Madhyapur Thimi, "Lamki" is Lamkichuha, "Syafrubensi" is Syafru.
    const parts = wanted.length >= 4 ? [...map].filter(([s, all]) => s.length >= 4 && (s.startsWith(wanted) || s.endsWith(wanted) || (s.length >= 5 && wanted.startsWith(s))) && all.length).flatMap(([, all]) => all) : [];
    const within = [...new Set(parts)].filter((h) => !district || inside(h, district)), sure = near[0] && near[0].score >= 0.8;
    if (within.length && within.length <= 12 && !sure) return { hits: within, close: true };
    if (there.length) return { hits: there.slice(0, 8), close: true };
  }
  return { hits: span ? narrow(span.hits) : [], close: !!span };
}
const OLD_DISTRICTS = DISTRICTS.map(([en]) => sound(en)), NOW_DISTRICTS = [...new Set(TODAY.map(([en]) => first(en)))];
export const findOld = (words: string[], town = false): Found<Old> => {
  const found = search(words, oldPlaces(), (o, d) => OLD_DISTRICTS[o.district] === d, OLD_DISTRICTS), towns = found.hits.filter((o) => o.kind !== 'v');
  return town && towns.length ? { ...found, hits: towns } : found;
};
export const findNow = (words: string[]): Found<number> => search(words, palikas(), (i, d) => first(TODAY[PALIKAS[i]!.district]![0]).startsWith(d), NOW_DISTRICTS);

/** The old places that are now in this palika, or in one ward of it. */
export function insideNow(palika: number, ward?: number): { old: Old; wards: number[] }[] {
  return OLD.flatMap((old) => { const wards = [...old.wards].filter(([, now]) => now.some((n) => n.palika === palika && (!ward || n.ward === ward))).map(([w]) => w); return wards.length ? [{ old, wards }] : []; });
}

/* ---------- Writing an address ---------- */

const TYPE = [['Rural Municipality', 'गाउँपालिका'], ['Municipality', 'नगरपालिका'], ['Sub-Metropolitan City', 'उपमहानगरपालिका'], ['Metropolitan City', 'महानगरपालिका']] as const;
const WAS = { v: ['VDC', 'गाविस'], m: ['Municipality', 'नगरपालिका'], s: ['Sub-Metropolitan City', 'उपमहानगरपालिका'], c: ['Metropolitan City', 'महानगरपालिका'] } as const;
const PROVINCE = [['Koshi', 'कोशी'], ['Madhesh', 'मधेश'], ['Bagmati', 'बागमती'], ['Gandaki', 'गण्डकी'], ['Lumbini', 'लुम्बिनी'], ['Karnali', 'कर्णाली'], ['Sudurpashchim', 'सुदूरपश्चिम']] as const;
const at = (lang: Lang) => (lang === 'ne' ? 1 : 0);
export const digits = (n: number | string, lang: Lang) => (lang === 'ne' ? String(n).replace(/\d/g, (d) => String.fromCharCode(0x0966 + Number(d))) : String(n));
export const palikaName = (i: number, lang: Lang) => `${lang === 'ne' ? PALIKAS[i]!.ne : PALIKAS[i]!.en} ${TYPE[PALIKAS[i]!.type][at(lang)]}`;
export const districtNow = (i: number, lang: Lang) => TODAY[PALIKAS[i]!.district]![at(lang)];
export const provinceNow = (i: number, lang: Lang) => `${PROVINCE[TODAY[PALIKAS[i]!.district]![2]]![at(lang)]}${lang === 'ne' ? ' प्रदेश' : ' Province'}`;
export const address = ({ palika, ward }: Now, lang: Lang) => `${palikaName(palika, lang)}${ward ? `-${digits(ward, lang)}` : ''}, ${districtNow(palika, lang)}`;
export const oldName = (o: Old, lang: Lang) => `${lang === 'ne' && o.ne ? o.ne : o.names[0]} ${WAS[o.kind][at(lang)]}`;
export const oldDistrict = (o: Old, lang: Lang) => DISTRICTS[o.district]![at(lang)];
/** 1, 2, 3, 5 becomes "1–3, 5". */
export function spans(wards: number[], lang: Lang): string {
  const runs: [number, number][] = [];
  for (const w of [...wards].sort((a, b) => a - b)) { const last = runs.at(-1); if (last && last[1] === w - 1) last[1] = w; else runs.push([w, w]); }
  return digits(runs.map(([a, b]) => (a === b ? a : `${a}–${b}`)).join(', '), lang);
}
