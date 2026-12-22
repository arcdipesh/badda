import type { EngineAdapter } from '@badda/core';

/** Shared three-letter pieces, 0 to 1. Forgives typos such as "compres" for "compress". */
function similarity(a: string, b: string): number {
  if (a === b) return 1;
  if (Math.min(a.length, b.length) < 4) return 0;
  const grams = (w: string) => new Set(Array.from({ length: w.length }, (_, i) => ` ${w} `.slice(i, i + 3)));
  const x = grams(a), y = grams(b);
  const shared = [...x].filter((g) => y.has(g)).length;
  const dice = (2 * shared) / (x.size + y.size);
  return dice >= 0.55 ? dice : 0;
}

const isNumber = (w: string) => /^\d/.test(w);

/**
 * Compares the query with every example phrase and scores each tool by its closest one.
 * Mostly how much of the query the example explains, a little how much of the example was said.
 * Words that belong to one tool count more than words shared by many.
 */
export const rulesIntent: EngineAdapter<'intent'> = {
  slot: 'intent',
  info: { id: 'rules', version: '2', name: 'Word rules', licence: 'Apache-2.0', downloadBytes: 0 },
  supports: () => true,
  load: async () => ({
    async run({ tokens, tools }) {
      const unique = (list: string[]) => [...new Set(list.filter((t) => !isNumber(t)))];
      const words = unique(tokens);
      if (!words.length) return [];
      const known = tools.map((t) => ({ id: t.id, examples: t.examples.map(unique), all: unique(t.examples.flat()) }));
      const weigh = (word: string) => {
        const owners = known.filter((t) => t.all.some((k) => similarity(word, k) > 0)).length;
        return Math.log(1 + tools.length / Math.max(1, owners));
      };
      const sum = (list: number[]) => list.reduce((a, b) => a + b, 0);
      const weights = new Map(words.map((w) => [w, weigh(w)]));
      const total = sum([...weights.values()]);
      const closest = (word: string, list: string[]) => Math.max(0, ...list.map((k) => similarity(word, k)));
      const score = (example: string[]) => {
        const explained = sum(words.map((w) => weights.get(w)! * closest(w, example))) / total;
        if (!explained) return 0;
        const said = sum(example.map((k) => closest(k, words))) / example.length;
        return explained * (0.75 + 0.25 * said);
      };
      return known
        .map((t) => ({ toolId: t.id, score: Math.max(0, ...t.examples.map(score)) }))
        .filter((m) => m.score > 0)
        .sort((a, b) => b.score - a.score || a.toolId.localeCompare(b.toolId));
    },
  }),
};
