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
 * Scores each tool by how much of the query its example phrases explain.
 * Words that belong to one tool count more than words shared by many.
 */
export const rulesIntent: EngineAdapter<'intent'> = {
  slot: 'intent',
  info: { id: 'rules', version: '1', name: 'Word rules', licence: 'Apache-2.0', downloadBytes: 0 },
  supports: () => true,
  load: async () => ({
    async run({ tokens, tools }) {
      const words = [...new Set(tokens.filter((t) => !isNumber(t)))];
      if (!words.length) return [];
      const vocab = tools.map((t) => ({ id: t.id, words: [...new Set(t.examples.flat().filter((w) => !isNumber(w)))] }));
      const strength = words.map((w) => vocab.map((v) => Math.max(0, ...v.words.map((k) => similarity(w, k)))));
      const weight = strength.map((row) => {
        const known = Math.max(1, row.filter((s) => s > 0).length);
        return Math.log(1 + tools.length / known);
      });
      const total = weight.reduce((a, b) => a + b, 0);
      return vocab
        .map((v, i) => ({ toolId: v.id, score: words.reduce((sum, _, w) => sum + weight[w]! * strength[w]![i]!, 0) / total }))
        .filter((m) => m.score > 0)
        .sort((a, b) => b.score - a.score || a.toolId.localeCompare(b.toolId));
    },
  }),
};
