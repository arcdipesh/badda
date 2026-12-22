import { splitWords } from './clean';

/** What the person says when they are talking to Badda himself: "timi ko hau?". Only whole sentences count, so "help me scan this" is still a request. */
export function createTalk(says: Record<string, string[]>): (raw: string) => string | null {
  const known = new Map(Object.entries(says).flatMap(([key, all]) => all.map((s) => [splitWords(s).join(' '), key] as const)));
  /** Words that change nothing: "kasto cha ta badda". */
  const extra = new Set(['badda', 'ta', 'na', 'hai', 'ni', 'ho', 'oi', 'hey', 'dai', 'बड्डा', 'त', 'न', 'है', 'नि']);
  return (raw) => {
    const words = splitWords(raw), whole = known.get(words.join(' '));
    return whole ?? known.get(words.filter((w) => !extra.has(w)).join(' ')) ?? null;
  };
}
