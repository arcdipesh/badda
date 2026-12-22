import { describe, expect, it } from 'vitest';
import { mathText, type AlgebraOp, type MathNode } from '@badda/core';
import { work } from '../packages/engines/src/algebra/engine';
import { derive } from '../packages/engines/src/algebra/derive';
import { value } from '../packages/engines/src/algebra/expr';
import { RULES } from '../tools/algebra/words';
import bank from './algebra-bank.json';

interface Problem { op: string; text: string; at?: (number | null)[]; roots?: number[]; from?: string; to?: string; value?: number | string | null }
const SPOTS = [0.37, 0.83, 1.71, 2.6, -0.41, -1.6];
const close = (a: number, b: number) => Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(a), Math.abs(b));

/** right, wrong, or skipped when Badda said it could not do it. */
function mark(p: Problem): { verdict: 'right' | 'wrong' | 'skipped'; got: string } {
  const op = (p.op === 'area' ? 'integrate' : p.op) as AlgebraOp;
  const r = work({ op, text: p.text, ...(p.op === 'area' ? { from: p.from, to: p.to } : p.op === 'limit' ? { at: p.to } : {}) });
  if (!r.ok) return { verdict: p.op === 'area' && p.value === null && r.reason === 'diverges' ? 'right' : r.reason === 'too-hard' ? 'skipped' : 'wrong', got: r.reason };
  const got = r.answer.map(mathText).join(' | '), is = (ok: boolean) => ({ verdict: ok ? 'right' as const : 'wrong' as const, got });
  if (p.at) {
    const answer = op === 'integrate' ? derive(r.answer[0]!, 'x') : r.answer[0]!;
    return is(p.at.every((want, i) => want === null || close(value(answer, { x: SPOTS[i]! }), want)));
  }
  if (p.roots) {
    const mine = r.answer.map((a) => (a.k === 'eq' ? value(a.right) : NaN)).filter((v) => !Number.isNaN(v)).sort((a, b) => a - b);
    return is(mine.length === new Set(p.roots).size && mine.every((m, i) => Math.abs(m - p.roots![i]!) < 1e-5 * Math.max(1, Math.abs(m))));
  }
  if (p.value === null) return is(r.note === 'no-limit');
  const v = r.answer[0] ? value(r.answer[0]) : NaN;
  return is(typeof p.value === 'string' ? v === (p.value === 'inf' ? Infinity : -Infinity) : close(v, p.value!));
}

describe('algebra against SymPy', () => {
  const marked = (bank as Problem[]).map((p) => ({ p, ...mark(p) }));
  it('never gives a wrong answer', () => {
    expect(marked.filter((m) => m.verdict === 'wrong').map((m) => `${m.p.op} ${m.p.text} ${m.p.from ?? ''} ${m.p.to ?? ''} → ${m.got} (${m.p.value ?? m.p.roots ?? ''})`)).toEqual([]);
  });
  it('can do nearly all of them', () => {
    const skipped = marked.filter((m) => m.verdict === 'skipped').map((m) => `${m.p.op} ${m.p.text} ${m.p.to ?? ''}`);
    if (process.env.SHOW) console.log(marked.length, skipped.length, skipped.join('\n'));
    expect(skipped.length).toBeLessThanOrEqual(marked.length * 0.02);
  });
});

describe('the steps are true too', () => {
  /** d/dx of a line that may still hold ∫ signs. */
  const slopeOf = (e: MathNode, x: string): MathNode => {
    if (e.k === 'int') return e.of;
    if (e.k === 'sum') return { k: 'sum', of: e.of.map((o) => slopeOf(o, x)) };
    if (e.k === 'prod' && e.of.some((o) => o.k === 'int')) {
      const i = e.of.findIndex((o) => o.k === 'int');
      return { k: 'prod', of: [...e.of.slice(0, i), slopeOf(e.of[i]!, x), ...e.of.slice(i + 1)] };
    }
    return derive(e, x);
  };
  const finish = (e: MathNode): MathNode => (e.k === 'diff' ? derive(e.of, e.by) : e.k === 'sum' || e.k === 'prod' ? { ...e, of: e.of.map(finish) } : e.k === 'pow' ? { ...e, base: finish(e.base), exp: finish(e.exp) } : e.k === 'fn' ? { ...e, arg: finish(e.arg) } : e);
  const agree = (a: MathNode, b: MathNode, by: string) => {
    const pairs = SPOTS.map((s) => [value(a, { [by]: s }), value(b, { [by]: s })] as const).filter((p) => p.every(Number.isFinite));
    return pairs.every(([p, q]) => close(p, q));
  };
  for (const op of ['derive', 'integrate'] as const) {
    it(op, () => {
      const wrong: string[] = [];
      for (const p of (bank as Problem[]).filter((q) => q.op === op)) {
        const r = work({ op, text: p.text });
        if (!r.ok) continue;
        for (const { rule, math } of r.steps) {
          if (math.k !== 'eq') continue;
          const { left, right } = math;
          if (left.k === 'diff' && rule !== 'du' && !agree(derive(left.of, left.by), finish(right), left.by)) wrong.push(`${p.text}: ${rule} ${mathText(math)}`);
          if (left.k === 'int' && !(right.k === 'int' && right.by !== left.by) && !agree(left.of, slopeOf(right, left.by), left.by)) wrong.push(`${p.text}: ${rule} ${mathText(math)}`);
        }
      }
      expect(wrong).toEqual([]);
    });
  }
});

describe('the algebra tool', () => {
  it('has words for every kind of step', () => {
    const used = new Set<string>();
    for (const p of bank as Problem[]) {
      const r = work({ op: (p.op === 'area' ? 'integrate' : p.op) as AlgebraOp, text: p.text, from: p.from, to: p.op === 'area' ? p.to : undefined, at: p.to });
      if (r.ok) r.steps.forEach((s) => used.add(s.rule));
    }
    expect([...used].filter((rule) => !RULES[rule])).toEqual([]);
  });
  it.each([
    ['2x sin 3x', '2*x*sin(3*x)'], ['sin 2x cos x', 'sin(2*x)*cos(x)'], ['sin^-1 x', 'asin(x)'], ['sin² x', 'sin(x)^2'], ['e^-x^2', 'e^(-x^2)'], ['1/2x', 'x/2'], ['२x³', '2*x^3'], ['|x-1|', 'abs(x - 1)'], ['√(x+1)', 'sqrt(x + 1)'], ['xy', 'x*y'],
  ])('reads %s', (typed, meant) => {
    const r = work({ op: 'simplify', text: typed });
    expect(r.ok && mathText(r.problem)).toBe(meant);
  });
  it.each(['x +', '(x', 'x ? 2', '', 'sin', '3 = ', 'x^', '1/0', '9^9^9^9', '('.repeat(500), 'x'.repeat(3000), '((((x+1)^9+1)^9+1)^9+1)^9'])('does not break on %s', (typed) => {
    for (const op of ['solve', 'derive', 'integrate', 'simplify', 'factor', 'expand', 'limit'] as const) {
      const from = performance.now();
      expect(typeof work({ op, text: typed, at: '0' }).ok).toBe('boolean');
      expect(performance.now() - from).toBeLessThan(1500);
    }
  });
  it.each([['x+y=5, x-y=1', 'x = 3 | y = 2'], ['x+y=2, 2x+2y=4', ''], ['x+y=2, x+y=3', ''], ['2x+3y-z=5, x-y+z=2, 3x+y+z=8', 'x = 1 | y = 2 | z = 3'], ['x + a = 3', 'x = 3 - a']])('solves %s', (text, want) => {
    const r = work({ op: 'solve', text });
    expect(r.ok && r.answer.map(mathText).join(' | ')).toBe(want);
  });
});
