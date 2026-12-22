import type { EngineAdapter } from '@badda/core';

/** A small, repeatable source of chance (mulberry32): the same seed deals the same guesses on every phone. */
export function dice(seed: number): () => number {
  let a = (seed * 2654435761) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Guesses the hidden cards many times over, plays each move out to the end on each guess, and picks the move that did best.
 * It never looks at hidden cards: the rules decide what a guess may use.
 */
export const sampling: EngineAdapter<'card-ai'> = {
  slot: 'card-ai',
  info: { id: 'sampling', version: '1', name: 'Card guesser', licence: 'Apache-2.0', downloadBytes: 0 },
  supports: () => true,
  load: async () => ({
    async run({ rules, state, tries, seed }, signal) {
      const roll = dice(seed), moves = rules.moves(state), me = rules.turn(state);
      if (!moves.length) throw new Error('there is no move to make');
      if (moves.length === 1) return moves[0];
      if (!tries) return rules.quick(rules.guess(state, roll), roll);
      const total = moves.map(() => 0);
      for (let n = 0; n < tries; n++) {
        // Every move is tried on the same guess, so that luck does not favour one.
        const guess = rules.guess(state, roll);
        moves.forEach((move, i) => {
          let at = rules.play(guess, move);
          while (!rules.over(at)) at = rules.play(at, rules.quick(at, roll));
          total[i]! += rules.scores(at)[me]!;
        });
        // Let the screen breathe.
        if (n % 4 === 3) await new Promise((resolve) => setTimeout(resolve));
        signal?.throwIfAborted();
      }
      return moves[total.indexOf(Math.max(...total))];
    },
  }),
};
