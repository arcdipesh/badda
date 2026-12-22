import { describe, expect, it } from 'vitest';
import { EngineHost, type EngineConfig, type GameRules } from '@badda/core';
import { adapters, engineConfig } from '@badda/engines';
import { LINES, START, moves, play, rules, winner, type Move, type State } from '../tools/bagh-chal/rules';
import { kept, place, refineMask } from '../tools/cutout/refine';
import { readPages } from '../tools/pdf/read';
import { phone } from './helpers';

describe('PDF page lists', () => {
  it.each([['1-3, 5', [1, 2, 3, 5]], ['2', [2]], ['3 1', [3, 1]], ['0', null], ['4-2', null], ['9', null], ['', null], ['a', null], ['1-', null]])(
    '%s', (text, pages) => expect(readPages(text, 6)).toEqual(pages));
});

const at = (rows: string, turn: State['turn'], hand = 0, captured = 0): State => ({ board: rows.replace(/\s/g, ''), turn, hand, captured });

describe('Bagh-Chal rules', () => {
  it('has the 56 lines of the real board', () => expect(LINES).toHaveLength(56));
  it('starts with goats free to use any of the 21 empty points', () => {
    expect(moves(START)).toHaveLength(21);
    expect(moves(play(START, { to: 12 }))).toHaveLength(12);
  });
  it('lets a tiger jump a goat only onto an empty point, along a line', () => {
    const free = at('T.... .G... ..... ..... .....', 'tiger');
    expect(moves(free)[0]).toEqual({ from: 0, to: 12, over: 6 });
    expect(play(free, moves(free)[0]!)).toMatchObject({ captured: 1, turn: 'goat', board: '............T............' });
    const guarded = at('T.... .G... ..G.. ..... .....', 'tiger');
    expect(moves(guarded).some((m) => m.over !== undefined)).toBe(false);
    // Point 1 has no diagonals.
    const noLine = at('.T... ..G.. ..... ..... .....', 'tiger');
    expect(moves(noLine).some((m) => m.over !== undefined)).toBe(false);
  });
  it('goats may not move until all are placed', () => {
    expect(moves(at('T.... .G... ..... ..... .....', 'goat', 3)).every((m) => m.from === undefined)).toBe(true);
    expect(moves(at('T.... .G... ..... ..... .....', 'goat', 0)).every((m) => m.from === 6)).toBe(true);
  });
  it('knows who won', () => {
    expect(winner(START)).toBeNull();
    expect(winner(at('T.... ..... ..... ..... .....', 'goat', 5, 5))).toBe('tiger');
    expect(winner(at('TGG.. GG... G.G.. ..... .....', 'tiger'))).toBe('goat');
  });
});

for (const engine of adapters.filter((a) => a.slot === 'game-ai')) {
  const config: EngineConfig = { ...engineConfig, 'game-ai': { default: engine.info.id, fallback: [] } };
  const host = new EngineHost(adapters, config, phone);
  const think = async (state: State, depth: number, margin = 0, seed = 1) =>
    (await host.run('game-ai', { rules: rules as GameRules<unknown, unknown>, state, depth, margin, seed })).value as Move;

  describe(`game engine "${engine.info.id}"`, () => {
    it('takes a free goat', async () => {
      expect((await think(at('T.... .G... ..... ..... ....T', 'tiger', 10), 3)).over).toBe(6);
    });
    it('blocks a capture', async () => {
      const state = at('T.... .G... ..... ..... .....', 'goat', 10);
      expect((await think(state, 2)).to).toBe(12);
    });
    it('finds the winning trap', async () => {
      const state = at('TGG.. GG... G.... ..... .....', 'goat', 1);
      expect(winner(play(state, await think(state, 3)))).toBe('goat');
    });
    it('plays a whole legal game, the same way every time', async () => {
      const game = async () => {
        let state = START;
        const log: string[] = [];
        for (let turn = 0; turn < 60 && !winner(state); turn++) {
          const move = await think(state, 2, 5, turn);
          expect(moves(state)).toContainEqual(move);
          state = play(state, move);
          log.push(JSON.stringify(move));
        }
        return log.join();
      };
      expect(await game()).toBe(await game());
    });
    it('answers in reasonable time on the hard level', async () => {
      let state = START;
      for (let i = 0; i < 12; i++) state = play(state, await think(state, 1, 0, i));
      const start = performance.now();
      await think(state, 5);
      console.log(`hard level: ${Math.round(performance.now() - start)} ms`);
      expect(performance.now() - start).toBeLessThan(4000);
    });
  });
}

describe('cutting out a subject', () => {
  // A dark square on a light ground, with a mask that is blurry and slightly too big.
  const side = 200, inside = (x: number, y: number) => x >= 60 && x < 140 && y >= 60 && y < 140;
  const photo = { data: new Uint8ClampedArray(side * side * 4), width: side, height: side };
  for (let y = 0; y < side; y++) for (let x = 0; x < side; x++) photo.data.set(inside(x, y) ? [40, 20, 20, 255] : [220, 225, 230, 255], (y * side + x) * 4);
  const mask = Float32Array.from({ length: 2500 }, (_, i) => {
    const far = Math.max(Math.abs((i % 50) - 24.5), Math.abs(Math.floor(i / 50) - 24.5));
    return Math.min(1, Math.max(0, (12 - far) / 3));
  });
  const solid = refineMask(photo, { mask, width: 50, height: 50 });
  const at = (x: number, y: number) => solid[y * side + x]!;

  it('snaps a rough mask to the real edge', () => {
    expect(at(100, 100)).toBeGreaterThan(250);
    expect(at(63, 100)).toBeGreaterThan(200);
    expect(at(56, 100)).toBeLessThan(90);
    expect(at(10, 10)).toBe(0);
    expect(kept(solid)).toBeCloseTo(0.16, 1);
  });
  it('puts it on nothing, or on a colour', () => {
    const clear = place(photo, solid, null), white = place(photo, solid, [255, 255, 255]);
    expect(clear[3]).toBe(0);
    expect(clear[(100 * side + 100) * 4 + 3]).toBeGreaterThan(250);
    expect([...white.slice(0, 4)]).toEqual([255, 255, 255, 255]);
    expect(white[(100 * side + 100) * 4]).toBeLessThan(45);
  });
});
