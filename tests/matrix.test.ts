import { describe, expect, it } from 'vitest';
import type { MathNode, MatrixTask } from '@badda/core';
import { readNumber, work } from '../packages/engines/src/matrix/engine';
import { add, mul, same, value } from '../packages/engines/src/algebra/expr';
import bank from './matrix-bank.json';

interface Marked extends MatrixTask { number?: string; grid?: string[][] | null; kind?: string; values?: string[] | null; roots?: [number, number][] }
const read = (t: string) => readNumber(t)!;
const equal = (cells: MathNode[][] | undefined, wanted: string[][]) => expect(cells?.every((r, i) => r.every((x, j) => same(x, read(wanted[i]![j]!))))).toBe(true);
const hasI = (e: MathNode): boolean => JSON.stringify(e, (_, v: unknown) => (typeof v === 'bigint' ? String(v) : v)).includes('"name":"i"');

describe('matrices, marked by SymPy', () => {
  const problems = bank as Marked[];
  for (const op of [...new Set(problems.map((p) => p.op))]) {
    it(`${op}: ${problems.filter((p) => p.op === op).length} problems`, () => {
      for (const p of problems.filter((q) => q.op === op)) {
        const got = work(p), about = JSON.stringify(p);
        expect(got.ok, about).toBe(true);
        if (!got.ok) return;
        if (p.op === 'inverse' && !p.grid) expect(got.note, about).toBe('no-inverse');
        else if (p.op === 'solve') {
          expect({ 'no-solution': 'none', endless: 'endless' }[got.note as string] ?? 'one', about).toBe(p.kind);
          if (p.values) got.values!.forEach((v, i) => expect(v.k === 'eq' && same(v.right, read(p.values![i]!)), about).toBe(true));
        } else if (p.op === 'eigen') {
          const found = got.eigen!.filter((e) => !hasI(e.value)).map((e) => value(e.value)).sort((a, b) => a - b);
          const real = p.roots!.filter(([, im]) => Math.abs(im) < 1e-9).map(([re]) => re);
          expect(found.length, about).toBe(real.length);
          found.forEach((v, i) => expect(v, about).toBeCloseTo(real[i]!, 5));
          expect(got.eigen!.length, about).toBe(p.roots!.length);
          // A · v is the same as λ · v, exactly.
          for (const { value: l, vectors } of got.eigen!) for (const v of vectors) {
            expect(v.some((x) => x.k !== 'num' || x.n !== 0n)).toBe(true);
            p.a.forEach((r, i) => expect(same(add(...r.map((x, j) => mul(read(x), v[j]!))), mul(l, v[i]!)), about).toBe(true));
          }
        } else if (p.number !== undefined) expect(same(got.number!, read(p.number)), about).toBe(true);
        else equal(got.grid?.cells, p.grid!);
      }
    });
  }
  it('reads numbers the ways people write them', () => {
    expect([' 0.50', '-3/4', '−7', '.5', '+2'].map((t) => value(read(t)))).toEqual([0.5, -0.75, -7, 0.5, 2]);
    for (const bad of ['', 'x', '1/0', '1.5/2', '1,5', '--1']) expect(readNumber(bad), bad).toBeNull();
  });
  it('explains sizes that do not fit', () => {
    const two = [['1', '2'], ['3', '4']], wide = [['1', '2', '3']];
    expect(work({ op: 'determinant', a: wide })).toEqual({ ok: false, reason: 'square' });
    expect(work({ op: 'multiply', a: two, b: wide })).toEqual({ ok: false, reason: 'inner-size' });
    expect(work({ op: 'add', a: two, b: wide })).toEqual({ ok: false, reason: 'same-size' });
    expect(work({ op: 'rank', a: [['1', 'k']] })).toEqual({ ok: false, reason: 'number' });
  });
});
