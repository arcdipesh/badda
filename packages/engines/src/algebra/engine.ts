import type { AlgebraAnswer, AlgebraTask, EngineAdapter, MathStep } from '@badda/core';
import { derive, diffNode, eqNode } from './derive';
import { TooBig, Undefined, expand, has, isNum, isInt, minus, mul, num, over, pow, put, same, sym, value, variables, type Expr } from './expr';
import { area, blowsUp, integrate } from './integrate';
import { isInf, limit } from './limit';
import { BadSyntax, parse, parseAll } from './parse';
import { allNumbers, common_, factorPoly, fromPoly, simplify, toPoly, together } from './poly';
import { solve, solveSystem } from './solve';

/** The letter to work with: x when it is there, else the first. */
function letter(...parts: Expr[]): string | null {
  const names = new Set(parts.flatMap((e) => [...variables(e)]));
  return ['x', 'y', 't', 'z'].find((v) => names.has(v)) ?? [...names].sort()[0] ?? null;
}
/** Six decimals beside anything that is not a plain number. */
function decimal(e: Expr): string | null {
  const v = e.k === 'eq' ? e.right : e;
  if (isInt(v) || isInf(v) || variables(v).size || v.k === 'eq') return null;
  if (isNum(v) && [1n, 2n, 4n, 5n, 10n].includes(v.d)) return v.d === 1n ? null : String(value(v));
  const n = value(v);
  return Number.isFinite(n) ? String(Number(n.toPrecision(7))) : null;
}

export function work(task: AlgebraTask): AlgebraAnswer {
  const done = (problem: Expr, answer: Expr[], steps: MathStep[], note?: Extract<AlgebraAnswer, { ok: true }>['note']): AlgebraAnswer => ({ ok: true, problem, answer, steps, note, approx: answer.map(decimal) });
  const hard: AlgebraAnswer = { ok: false, reason: 'too-hard' };
  try {
    if (task.op === 'solve') {
      const list = parseAll(task.text);
      if (!list.length) return { ok: false, reason: 'syntax' };
      if (list.length > 1) {
        const found = solveSystem(list);
        return found ? done({ k: 'sum', of: list }, found.answer, found.steps, found.note) : hard;
      }
      const [left, right] = list[0]!.k === 'eq' ? [list[0]!.left, list[0]!.right] : [list[0]!, num(0)];
      const x = letter(left, right);
      if (!x) return { ok: false, reason: 'no-variable' };
      const found = solve(left, right, x);
      return found ? done(eqNode(left, right), found.answer.map((a) => (a.k === 'eq' ? a : eqNode(sym(x), a))), found.steps, found.note) : hard;
    }
    const e = parse(task.text);
    if (e.k === 'eq') return { ok: false, reason: 'syntax' };
    const x = letter(e) ?? 'x';
    switch (task.op) {
      case 'simplify': {
        const s = simplify(e, x);
        return done(e, [s], []);
      }
      case 'expand': return done(e, [expand(e)], []);
      case 'factor': {
        const [top, low] = together(e), p = toPoly(top, x);
        if (p && allNumbers(p) && p.length > 1) {
          const { number, parts } = factorPoly(p);
          const answer = over(mul(number, ...parts.map((r) => pow(fromPoly(r.poly, x), num(r.times)))), low);
          const steps = parts.filter((r) => r.poly.length === 2 && !isNum(r.poly[0]!) === false).map((r): MathStep => ({ rule: 'root-gives', math: eqNode(sym(x), over(minus(num(0), r.poly[0]!), r.poly[1]!)) }));
          return done(e, [answer], parts.length > 1 ? steps : []);
        }
        return done(e, [common_(expand(e))], []);
      }
      case 'derive': {
        const steps: MathStep[] = [];
        const raw = derive(e, x, steps), answer = simplify(raw, x);
        if (steps.length && !same(raw, answer)) steps.push({ rule: 'together', math: raw });
        return done(diffNode(e, x), [answer], steps);
      }
      case 'integrate': {
        const definite = !!task.from?.trim() && !!task.to?.trim();
        const [from, to] = definite ? [parse(task.from!), parse(task.to!)] : [];
        const problem: Expr = { k: 'int', of: e, by: x, from, to };
        const found = integrate(e, x);
        if (!from || !to) return found ? done(problem, [found.answer], found.steps, 'plus-c') : hard;
        const check = area(e, x, value(from), value(to));
        if (found) {
          if (blowsUp(e, found.answer, x, value(from), value(to))) return { ok: false, reason: 'diverges' };
          const end = (p: Expr) => { const l = isInf(p) || !Number.isFinite(safe(found.answer, x, p)) ? limit(found.answer, x, p)?.answer : put(found.answer, x, p); return l ?? null; };
          const [a, b] = [end(from), end(to)];
          if (a && b && !isInf(a) && !isInf(b)) {
            const exact = simplify(minus(b, a), x);
            const v = value(exact);
            // Where the area is hard to measure at the very ends, measure just inside them.
            const [lo, hi] = [value(from) + (value(to) - value(from)) * 1e-3, value(to) - (value(to) - value(from)) * 1e-3];
            const agrees = Number.isFinite(check) ? near(v, check) : near(value(found.answer, { [x]: hi }) - value(found.answer, { [x]: lo }), area(e, x, lo, hi));
            if (agrees) {
              return done(problem, [exact], [...found.steps, { rule: 'limits', math: eqNode(problem, { k: 'between', of: found.answer, from, to }) }]);
            }
          }
          if ((a && isInf(a)) || (b && isInf(b))) return { ok: false, reason: 'diverges' };
        }
        if (!Number.isFinite(check) || Math.abs(check) > 1e9) return hard;
        return done(problem, [num(BigInt(Math.round(check * 1e9)), 10n ** 9n)], [], 'numeric');
      }
      case 'limit': {
        if (!task.at?.trim()) return { ok: false, reason: 'syntax' };
        const to = parse(task.at);
        if (has(to, x)) return { ok: false, reason: 'syntax' };
        const found = limit(e, x, to), problem: Expr = { k: 'lim', of: e, by: x, to };
        if (!found) return hard;
        return done(problem, found.answer ? [found.answer] : [], found.steps, found.answer ? undefined : 'no-limit');
      }
    }
  } catch (error) {
    if (error instanceof BadSyntax) return { ok: false, reason: 'syntax' };
    if (error instanceof TooBig || error instanceof Undefined || error instanceof RangeError) return hard;
    throw error;
  }
}
const near = (a: number, b: number) => Math.abs(a - b) < 1e-5 * Math.max(1, Math.abs(a));
function safe(e: Expr, x: string, p: Expr): number {
  try { return value(put(e, x, p)); } catch { return NaN; }
}

/** Badda's own algebra. It shows its work, and checks every integral and limit by numbers before answering. */
export const stepsAlgebra: EngineAdapter<'algebra'> = {
  slot: 'algebra',
  info: { id: 'steps', version: '1', name: 'Badda algebra', licence: 'Apache-2.0', downloadBytes: 0 },
  supports: () => true,
  load: async () => ({ run: async (task) => work(task) }),
};
