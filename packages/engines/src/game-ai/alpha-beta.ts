import type { EngineAdapter } from '@badda/core';

/** Small and repeatable: the same seed gives the same number. */
const pick = (seed: number, size: number) => ((Math.imul(seed + 1, 2654435761) >>> 0) % 997) % size;

/** Looks a fixed number of moves ahead, so a game replays the same way on every phone. */
export const alphaBeta: EngineAdapter<'game-ai'> = {
  slot: 'game-ai',
  info: { id: 'alpha-beta', version: '1', name: 'Alpha-beta', licence: 'Apache-2.0', downloadBytes: 0 },
  supports: () => true,
  load: async () => ({
    async run({ rules, state, depth, margin, seed }, signal) {
      const search = (at: unknown, left: number, alpha: number, beta: number): number => {
        // Winning sooner is better, so a win further away counts for less.
        if (rules.over(at)) return rules.score(at) * (1 + left / 100);
        if (left === 0) return rules.score(at);
        for (const move of rules.moves(at)) {
          const value = -search(rules.play(at, move), left - 1, -beta, -alpha);
          if (value >= beta) return value;
          if (value > alpha) alpha = value;
        }
        return alpha;
      };
      const scored: { move: unknown; value: number }[] = [];
      let best = -Infinity;
      for (const move of rules.moves(state)) {
        // The window stays open by `margin`, so near-best moves keep their true value.
        const value = -search(rules.play(state, move), depth - 1, -Infinity, -(best - margin - 1));
        scored.push({ move, value });
        best = Math.max(best, value);
        // Let the screen breathe between moves.
        await new Promise((resolve) => setTimeout(resolve));
        signal?.throwIfAborted();
      }
      if (!scored.length) throw new Error('there is no move to make');
      const good = scored.filter((s) => s.value >= best - margin);
      return good[pick(seed, good.length)]!.move;
    },
  }),
};
