import type { EngineAdapter, TypedPart } from '@badda/core';
import { inContext } from './context';
import { OWN, verbForms } from './forms';
import { guess, read, type Found } from './search';
import { WordList } from './words';

/** Six spellings are plenty to choose from on a phone. */
const SHOWN = 6;

export interface Transliterator {
  word(roman: string): string[];
  text(text: string): TypedPart[];
}

/** `words` and `chat` are the two files in packages/engines/data/nepali. */
export function createTransliterator(words: string, chat: string): Transliterator {
  const list = new WordList(words);
  const everyday = new Map(chat.split('\n').filter(Boolean).map((line) => {
    const [roman, nepali] = line.split('\t');
    return [roman!, nepali!.split(' ')];
  }));
  /** As common as a word seen about 45 times. */
  const verbs = WordList.of(verbForms(), 5.5);
  const known = (key: string): Found[] => {
    const best = new Map<string, Found>();
    for (const found of [...read(key, list), ...read(key, verbs)]) if (found.cost < (best.get(found.word)?.cost ?? Infinity)) best.set(found.word, found);
    return [...best.values()].sort((a, b) => a.cost - b.cost);
  };
  const seen = new Map<string, string[]>();

  function word(roman: string): string[] {
    const key = roman.toLowerCase();
    let choices = seen.get(key);
    if (!choices) {
      choices = [...(OWN[key] ?? []), ...(everyday.get(key) ?? []), ...known(key).slice(0, SHOWN).map((f) => f.word)];
      if (choices.length < 3) choices.push(...guess(key, list).slice(0, 4).map((f) => f.word));
      choices = [...new Set(choices)].slice(0, SHOWN);
      if (seen.size > 5000) seen.clear();
      seen.set(key, choices);
    }
    return choices;
  }

  function text(input: string): TypedPart[] {
    // Addresses, @names, #tags and codes such as "A4" stay as they are.
    const pieces = input.match(/\S*(?:[@#/\\]|\.[a-z]|[a-z]\d|\d[a-z])\S*|[a-z]+|[^a-z]+/gi) ?? [];
    const plain = (piece: string) => /^[a-z]+$/i.test(piece);
    const beside = (at: number, step: number) => {
      // A full stop or a new line ends the sentence, so nothing beyond it counts.
      const between = pieces[at + step] ?? '', next = pieces[at + 2 * step];
      return next && plain(next) && !/[.?!।\n,]/.test(between) ? next : undefined;
    };
    return pieces.map((piece, at) => {
      if (!plain(piece)) {
        return /[a-z]/i.test(piece) ? piece
          : piece.replace(/\d/g, (d) => String.fromCharCode(0x0966 + Number(d))).replace(/(?<!\.)\.(?=\s|$)/g, '।');
      }
      const choices = word(piece);
      // "PDF" and "SMS" are names; the Nepali spelling is one tap away.
      if (piece.length > 1 && piece === piece.toUpperCase()) return { typed: piece, choices: [piece, ...choices].slice(0, SHOWN + 1) };
      const likely = inContext(piece, beside(at, -1), beside(at, 1));
      return { typed: piece, choices: [...new Set([...(likely ? [likely] : []), ...choices, piece])] };
    });
  }
  return { word, text };
}

/** Finds real Nepali words that a romanized word can be, and puts the common ones first. */
export const wordListTranslit: EngineAdapter<'translit'> = {
  slot: 'translit',
  info: { id: 'word-list', version: '1.0.0', name: 'Badda word list', licence: 'Apache-2.0, with a CC BY-SA 4.0 word list', downloadBytes: 390_000 },
  supports: () => true,
  load: async () => {
    const file = async (name: string) => {
      const answer = await fetch(new URL(`nepali/${name}`, document.baseURI));
      if (!answer.ok) throw new Error(`nepali/${name}: ${answer.status}`);
      return answer.text();
    };
    const [words, chat] = await Promise.all([file('words.txt'), file('chat.txt')]);
    const { text } = createTransliterator(words, chat);
    return { run: async (input) => text(input.text) };
  },
};
