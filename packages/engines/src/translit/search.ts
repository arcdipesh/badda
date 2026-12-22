import { CONSONANTS, COST, SIGNS, VOWELS, type Reading } from './readings';
import type { Span, WordList } from './words';

/** Endings that Nepali writes joined to the word before, alone or after हरू. */
const CASES = 'को का की मा ले लाई बाट सँग सित देखि सम्म भन्दा तिर प्रति द्वारा भित्र बाहिर माथि सहित बिना झैं जस्तो जस्तै पनि नै मै कै अनुसार विरुद्ध सम्बन्धी मध्ये बीच'.split(' ');
const ENDINGS = new Set([...CASES, 'हरू', ...CASES.map((c) => `हरू${c}`), 'लाईपनि', 'माथिको', 'सम्मको', 'बाटै', 'देखिको', 'मार्फत', 'भरि']);
const VIRAMA = '्';

/** consonant: the last letter waits for a vowel. vowel: a sign or vowel was just written. */
type After = 'start' | 'consonant' | 'vowel';
interface State { text: string; after: After; span: Span | null; cost: number; stem: number; ended: boolean }
export interface Found { word: string; cost: number; known: boolean }

const LONGEST = 3;
const BEAM = 400, FREE_BEAM = 24;

/** Reads a romanized word. `list` keeps only real words; without it every reading is allowed. */
export function read(roman: string, list: WordList | null): Found[] {
  const letters = squeeze(roman);
  const layers: Map<string, State>[] = Array.from({ length: letters.length + 1 }, () => new Map());
  const put = (at: number, state: State) => {
    const key = `${state.after}|${state.ended}|${state.text}`;
    const old = layers[at]!.get(key);
    if (!old || old.cost > state.cost) layers[at]!.set(key, state);
  };
  const grow = (state: State, nepali: string, cost: number, after: After): State | null => {
    let span = state.span;
    if (list && !state.ended) {
      span = nepali ? list.walk(state.span!, nepali) : state.span;
      if (!span) return null;
    }
    return { ...state, text: state.text + nepali, span, cost: state.cost + cost, after };
  };
  put(0, { text: '', after: 'start', span: list?.start() ?? null, cost: 0, stem: 0, ended: false });

  for (let at = 0; at < letters.length; at++) {
    let states = [...layers[at]!.values()];
    const limit = list ? BEAM : FREE_BEAM;
    if (states.length > limit) states = states.sort((a, b) => a.cost - b.cost).slice(0, limit);
    for (const state of states) {
      for (let size = Math.min(LONGEST, letters.length - at); size > 0; size--) {
        const piece = letters.slice(at, at + size), next = at + size;
        const go = (nepali: string, cost: number, after: After) => {
          const grown = grow(state, nepali, cost, after);
          if (grown) put(next, grown);
        };
        // A vowel after a consonant is a sign; anywhere else it is a letter of its own.
        const vowels = state.after === 'consonant' ? SIGNS : VOWELS;
        const last = at + size === letters.length;
        for (const [nepali, usual] of vowels.get(piece) ?? []) {
          // People leave out a silent last "a" ("ghar"), so one that is typed is often long ("kura"), except in verbs ("garcha").
          const cost = piece === 'a' && last && state.after === 'consonant' ? (nepali ? 1 : list || /ch+a$/.test(letters) ? 1 : 3) : usual;
          go(nepali, cost, 'vowel');
          if (piece !== 'y') {
            go(`${nepali}ँ`, cost + COST.untypedMark, 'vowel');
            go(`${nepali}ं`, cost + COST.untypedMark, 'vowel');
          }
        }
        if (list && state.after === 'consonant') for (const [nepali, cost] of VOWELS.get(piece) ?? []) if (size < 3 && !/^[अआ]/.test(nepali)) go(nepali, cost + COST.silent + 2, 'vowel');
        // "gaye" for गए and "hajuraama": a glide between vowels that is only sound.
        // "kh" is one letter. Read as two, it needs a good reason.
        const split = piece === 'h' && /[kgcjtdpbs]/.test(letters[at - 1] ?? '') ? 9 : 0;
        const before: Reading[] = state.after === 'consonant'
          ? [[VIRAMA, COST.join], ['', /^[yrlwv]/.test(piece) ? COST.silentBeforeGlide : COST.silent]] : [['', 0]];
        for (const [nepali, usual] of CONSONANTS.get(piece) ?? []) {
          let cost = usual;
          // "garchu", "khancha": in verb endings ch is छ.
          if (piece === 'ch' && at > 1 && VERB_END.test(letters.slice(at))) cost = nepali === 'छ' ? 0 : 4;
          // ज्ञान at the start, गर्ग्यो in the middle.
          if (piece === 'gy' && at > 0) cost = nepali === 'ज्ञ' ? 2 : 0;
          if (/^[ंँ]/.test(nepali)) {
            if (state.after !== 'start') go(nepali, cost, 'vowel');
            continue;
          }
          for (const [link, extra] of before) go(link + nepali, cost + extra + split, 'consonant');
        }
        if ((piece === 'n' || piece === 'm') && state.after !== 'start') {
          const vowelNext = /^[aeiouy]/.test(letters.slice(next));
          if (!vowelNext) {
            go('ं', COST.anusvara + (last ? 3 : 0), 'vowel');
            // "aaunda", "khaandai", "jaanchha": the n before these is a nasal vowel or a full न.
            if (/(u|aa)$/.test(letters.slice(0, at)) && /^d(a|ai|aina|ina|o|i)$/.test(letters.slice(next))) go('ँ', 0, 'vowel');
            go('ँ', COST.chandrabindu - (last ? 1 : 0), 'vowel');
          }
        }
        if (size === 2 && piece[0] === piece[1]) for (const [nepali, cost] of CONSONANTS.get(piece[0]!) ?? []) {
          for (const [link, extra] of before) go(link + nepali, cost + extra + COST.double, 'consonant');
          for (const [link, extra] of before) go(`${link}${nepali}${VIRAMA}${nepali}`, cost + extra, 'consonant');
        }
      }
    }
    // A finished word can go on with a joined ending.
    if (list && at > 1) for (const state of layers[at]!.values()) {
      if (state.ended) continue;
      const weight = list.weight(state.span!);
      if (weight === undefined || weight < 3) continue;
      const stem = { ...state, ended: true, stem: weight, cost: state.cost + COST.ending, after: 'start' as const, text: `${state.text}|` };
      put(at, stem);
      // It joined after this layer was read, so read it now.
      extend(stem, at);
    }
  }

  function extend(stem: State, at: number) {
    const rest = letters.slice(at);
    for (const [ending, cost] of endingsFor(rest)) if (ENDINGS.has(ending)) put(letters.length, { ...stem, text: stem.text + ending, cost: stem.cost + cost, after: 'vowel' });
  }

  const found = new Map<string, Found>();
  const add = (word: string, plain: number, known: boolean) => {
    // Both are used; dictionaries write हरू.
    const cost = plain + (/हरु/.test(word) ? 5 : 0);
    const old = found.get(word);
    if (!old || old.cost > cost) found.set(word, { word, cost, known });
  };
  for (const state of layers[letters.length]!.values()) {
    if (state.ended) {
      if (!state.text.endsWith('|')) add(state.text.replace('|', ''), state.cost - RARITY * state.stem, true);
      continue;
    }
    for (const [end, extra] of state.after === 'consonant' ? [['', 0], [VIRAMA, COST.endJoined]] as const : [['', 0]] as const) {
      const last = grow(state, end, extra, 'vowel');
      if (!last) continue;
      const weight = list?.weight(last.span!);
      if (list && weight === undefined) continue;
      add(last.text, last.cost - RARITY * (weight ?? 0), !!list);
    }
  }
  return [...found.values()].sort((a, b) => a.cost - b.cost);
}

const VERB_END = /^ch(u|a|au|an|in|as|un|hu|ha)$/;

/** How much a word seen twice as often may cost more. */
export const RARITY = 1.6;

const JOINED = /^(.{3,}?)((?:haru|haroo)?(?:ko|ka|ki|ma|maa|le|lai|laai|bata|baata|sanga|sita|dekhi|samma|bhanda|tira|prati|dwara)?)$/;
/** For words nobody listed, such as names: the plainest readings, with a known ending where there is one. */
export function guess(roman: string, list: WordList): Found[] {
  const plain = read(roman, null).slice(0, 6);
  const [, stem = '', ending = ''] = JOINED.exec(roman.toLowerCase()) ?? [];
  if (!ending) return plain;
  const tail = read(ending, null).find((f) => ENDINGS.has(f.word)) ?? { word: '', cost: 0 };
  if (!tail.word) return plain;
  const stems = [...read(stem, list).slice(0, 2), ...read(stem, null).slice(0, 4)];
  return [...stems.map((f) => ({ word: f.word + tail.word, cost: f.cost, known: false })), ...plain];
}

const cache = new Map<string, Reading[]>();
/** Joined endings that `roman` can be, read freely. */
function endingsFor(roman: string): Reading[] {
  if (roman.length > 9) return [];
  let known = cache.get(roman);
  if (!known) {
    known = read(roman.replace(/haru/, 'haroo'), null).concat(read(roman, null)).slice(0, 120).map((f): Reading => [f.word, f.cost]);
    if (cache.size > 500) cache.clear();
    cache.set(roman, known);
  }
  return known;
}

/** Three or more of a letter is only feeling: "hajurrr", "kasssto". */
const squeeze = (roman: string) => roman.toLowerCase().replace(/([a-z])\1{2,}/g, '$1$1');
