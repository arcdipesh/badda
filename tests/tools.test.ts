import { describe, expect, it } from 'vitest';
import { EngineHost, type EngineConfig, type GameRules } from '@badda/core';
import { adapters, engineConfig } from '@badda/engines';
import { LINES, START, moves, play, rules, winner, type Move, type State } from '../tools/bagh-chal/rules';
import { kept, place, refineMask } from '../tools/cutout/refine';
import { readPages } from '../tools/pdf/read';
import { applyLook } from '../tools/scan/look';
import { flatten, isA4, pageShape } from '../tools/scan/warp';
import { ticks } from '../tools/statistics/charts';
import { nepalTime } from '../tools/dates/strip';
import { only, readTable, together } from '../tools/statistics/table';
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

describe('scanning', () => {
  /** What a camera sees of a flat page: turned, tilted and pushed back. */
  const seen = (w: number, h: number, tiltX: number, tiltY: number, spin: number) => {
    const focal = 0.75, far = 3.2;
    return [[-w, -h], [w, -h], [w, h], [-w, h]].map(([x, y]) => {
      const [sx, sy] = [x! * Math.cos(spin) - y! * Math.sin(spin), x! * Math.sin(spin) + y! * Math.cos(spin)];
      const [ax, az] = [sx * Math.cos(tiltY), sx * Math.sin(tiltY)];
      const [ay, bz] = [sy * Math.cos(tiltX) - az * Math.sin(tiltX), sy * Math.sin(tiltX) + az * Math.cos(tiltX)];
      return { x: 0.5 + (focal * ax) / (far + bz), y: 0.5 + (focal * ay) / (far + bz) };
    });
  };
  it.each([[0, 0, 0], [0.5, 0.3, 0.2], [0.6, -0.4, 0.1], [-0.45, 0.5, -0.3], [0.7, 0, 0]])('finds A4 again at tilt %s, %s and spin %s', (tiltX, tiltY, spin) => {
    expect(isA4(pageShape(seen(1, Math.SQRT2, tiltX, tiltY, spin), 1000, 1000), 1)).toBe(true);
  });
  it('keeps a card the shape of a card', () => {
    expect(pageShape(seen(1.586, 1, 0.5, 0.3, 0.1), 1000, 1000)).toBeCloseTo(1.586, 1);
  });

  const dots = (width: number, height: number, colour: (x: number, y: number) => number[]) => {
    const data = new Uint8ClampedArray(width * height * 4);
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) data.set([...colour(x, y), 255], (y * width + x) * 4);
    return { data, width, height };
  };
  it('flattens the page and turns it', () => {
    // Four coloured quarters inside a slanted shape.
    const corners = [{ x: 0.2, y: 0.1 }, { x: 0.9, y: 0.2 }, { x: 0.8, y: 0.9 }, { x: 0.1, y: 0.8 }];
    const marks = corners.map((c) => [c.x * 0.8 + 0.1, c.y * 0.8 + 0.1]);
    const photo = dots(400, 400, (x, y) => {
      const near = marks.findIndex(([mx, my]) => Math.hypot(x / 400 - mx!, y / 400 - my!) < 0.06);
      return [[255, 0, 0], [0, 255, 0], [0, 0, 255], [255, 255, 0]][near] ?? [200, 200, 200];
    });
    const corner = (page: ReturnType<typeof flatten>, u: number, v: number) => [...page.data.slice((Math.round(v * page.height) * page.width + Math.round(u * page.width)) * 4)].slice(0, 3);
    const flat = flatten(photo, corners, 0, 1000), turned = flatten(photo, corners, 1, 1000);
    expect(corner(flat, 0.1, 0.1)).toEqual([255, 0, 0]);
    expect(corner(flat, 0.9, 0.1)).toEqual([0, 255, 0]);
    expect(corner(flat, 0.9, 0.9)).toEqual([0, 0, 255]);
    // Clockwise: the top left goes to the top right.
    expect(corner(turned, 0.9, 0.1)).toEqual([255, 0, 0]);
    expect([turned.width, turned.height]).toEqual([flat.height, flat.width]);
  });
  it('keeps an ID photo as it is, but clears a shadow', () => {
    const light = (x: number) => 170 + (x / 500) * 60;
    const page = dots(500, 320, (x, y) => {
      if (x > 30 && x < 180 && y > 40 && y < 250) return [light(x) * 0.45, light(x) * 0.55, light(x) * 0.75];
      const shade = x > 330 ? 0.72 : 1;
      return [light(x) * shade, light(x) * shade, light(x) * 0.96 * shade];
    });
    applyLook(page, 'clean');
    const at = (x: number, y: number) => [...page.data.slice((y * 500 + x) * 4, (y * 500 + x) * 4 + 3)];
    const [middle, edge] = [at(105, 145), at(40, 60)];
    // No bleached centre, and still blue.
    middle.forEach((v, k) => expect(Math.abs(v - edge[k]!)).toBeLessThan(14));
    expect(middle[2]! - middle[0]!).toBeGreaterThan(50);
    expect(middle[0]!).toBeLessThan(140);
    at(430, 160).forEach((v) => expect(v).toBeGreaterThan(235));
    at(250, 20).forEach((v) => expect(v).toBeGreaterThan(235));
  });
  it('turns uneven light into white paper and keeps the ink', () => {
    const make = () => dots(400, 560, (x, y) => {
      const light = 90 + (x / 400) * 130, ink = y % 28 < 4 && x % 9 < 6 && x > 40 && x < 360;
      return ink ? [light * 0.2, light * 0.2, light * 0.25] : [light, light * 0.98, light * 0.9];
    });
    for (const look of ['clean', 'print'] as const) {
      const page = make();
      applyLook(page, look);
      const at = (x: number, y: number) => page.data[(y * 400 + x) * 4]!;
      expect(at(20, 300), look).toBeGreaterThan(235);
      expect(at(385, 300), look).toBeGreaterThan(235);
      expect(at(45, 282), look).toBeLessThan(70);
      expect(at(351, 282), look).toBeLessThan(70);
    }
  });
});

for (const engine of adapters.filter((a) => a.slot === 'scan-edges')) {
  const host = new EngineHost(adapters, { ...engineConfig, 'scan-edges': { default: engine.info.id, fallback: [] } }, phone);
  const find = async (colour: (x: number, y: number) => number) => {
    const data = new Uint8ClampedArray(600 * 800 * 4);
    for (let y = 0, seed = 3; y < 800; y++) {
      for (let x = 0; x < 600; x++) {
        seed = (seed * 16807) % 2147483647;
        const v = colour(x, y) + (seed % 12) - 6;
        data.set([v, v, v, 255], (y * 600 + x) * 4);
      }
    }
    return (await host.run('scan-edges', { image: { data, width: 600, height: 800 } as ImageData })).value;
  };
  describe(`page finder "${engine.info.id}"`, () => {
    it('finds a slanted page with print on it', async () => {
      const quad = [[120, 90], [500, 130], [470, 700], [90, 660]];
      const inside = (x: number, y: number) => quad.every(([ax, ay], i) => {
        const [bx, by] = quad[(i + 1) % 4]!;
        return (bx! - ax!) * (y - ay!) - (by! - ay!) * (x - ax!) > 0;
      });
      const found = await find((x, y) => (!inside(x, y) ? 90 : y % 30 < 5 && x > 180 && x < 420 && x % 11 < 7 ? 60 : 225));
      expect(found!.confidence).toBeGreaterThan(0.8);
      found!.corners.forEach((c, i) => {
        expect(Math.abs(c.x * 600 - quad[i]![0]!)).toBeLessThan(9);
        expect(Math.abs(c.y * 800 - quad[i]![1]!)).toBeLessThan(9);
      });
    });
    it('is not sure when there is no page', async () => {
      expect((await find(() => 140))?.confidence ?? 0).toBeLessThan(0.7);
    });
  });
}

describe('statistics data', () => {
  const names = (raw: string, header?: boolean) => readTable(raw, header)?.columns.map((c) => c.name);
  const numbers = (raw: string) => readTable(raw)?.columns.map((c) => c.numbers);
  it('reads cells from a spreadsheet, CSV, and plain lists', () => {
    expect(numbers('a\tb\n1\t2\n3\t4')).toEqual([[1, 3], [2, 4]]);
    expect(numbers('a,b\n1,2\n3,4')).toEqual([[1, 3], [2, 4]]);
    expect(numbers('a;b\r\n1.5;2\r\n3;4')).toEqual([[1.5, 3], [2, 4]]);
    for (const list of ['12 15 18', '12, 15, 18', '12\n15\n18', '१२ १५ १८']) expect(numbers(list)).toEqual([[12, 15, 18]]);
    expect(numbers('1 2\n3 4')).toEqual([[1, 3], [2, 4]]);
  });
  it('keeps commas and quotes inside a cell', () => {
    const t = readTable('place,cost\n"Lalitpur, Patan","1,20,000"\n"the ""old"" one",45%')!;
    expect(t.columns[0]!.cells).toEqual(['Lalitpur, Patan', 'the "old" one']);
    expect(t.columns[1]!.numbers).toEqual([120000, 45]);
  });
  it('leaves gaps empty and keeps rows together', () => {
    const t = readTable('x\ty\n1\t5\n\t6\n3\tn/a\n4\t8')!;
    expect(t.columns.map(only)).toEqual([[1, 3, 4], [5, 6, 8]]);
    expect(together(t.columns)).toEqual([[1, 4], [5, 8]]);
  });
  it('names columns', () => {
    expect(names('1,2\n3,4')).toEqual(['Column 1', 'Column 2']);
    expect(names('a,a\n3,4')).toEqual(['a', 'a (2)']);
    expect(names('2023,2024\n3,4', true)).toEqual(['2023', '2024']);
    expect(readTable('  \n ')).toBeNull();
  });
  it('counts odd cells in a column of numbers', () => {
    const t = readTable(`x\n${Array.from({ length: 19 }, (_, i) => i).join('\n')}\nabout 5`)!;
    expect([t.columns[0]!.numeric, t.columns[0]!.odd]).toEqual([true, 1]);
    expect(readTable('id\nA1\nB2\n3')!.columns[0]!.numeric).toBe(false);
  });
  it('picks round axis numbers', () => {
    expect(ticks(0, 100)).toEqual([0, 20, 40, 60, 80, 100]);
    expect(ticks(0.13, 0.31, 4)).toEqual([0.15, 0.2, 0.25, 0.3]);
  });
});

describe('the clock on the home page', () => {
  it('shows the day and time in Nepal, wherever the phone is', () => {
    // 18:14:59 in London is one second before midnight in Kathmandu.
    expect(nepalTime(new Date('2026-12-22T18:14:59Z'))).toEqual({ ad: { year: 2026, month: 12, day: 22 }, hour: 23, minute: 59, second: 59 });
    expect(nepalTime(new Date('2026-12-22T18:15:00Z'))).toEqual({ ad: { year: 2026, month: 12, day: 23 }, hour: 0, minute: 0, second: 0 });
  });
});
