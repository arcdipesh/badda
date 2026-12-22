import type { AlgebraAnswer, MathStep } from '@badda/core';
import { eqNode } from './derive';
import {
  MINUS, TWO, Undefined, ZERO, add, expand, factors, fn, has, isNegative, isNum, isOne, isZero, key, minus, mul, neg, num, over, pow, same, split, sqrt, swap, sym, terms, value, variables, type Expr,
} from './expr';
import { solveTable } from './integrate';
import { allNumbers, factorPoly, fromPoly, primitive, simplify, toPoly, together } from './poly';

type Note = Extract<AlgebraAnswer, { ok: true }>['note'];
export interface Solved { answer: Expr[]; steps: MathStep[]; note?: Note }

const is = (x: string, v: Expr) => eqNode(sym(x), v);
const real = (e: Expr) => Number.isFinite(value(e, Object.fromEntries([...variables(e)].map((v, i) => [v, 1.3 + i]))));

/** Solves one equation for x. Undefined when Badda does not know how. */
export function solve(left: Expr, right: Expr, x: string, depth = 0): Solved | undefined {
  const steps: MathStep[] = [];
  const all = minus(left, right);
  const [top, low] = together(all);
  if (has(low, x) && toPoly(low, x)) steps.push({ rule: 'clear', math: eqNode(expand(top), ZERO) });
  const p = toPoly(top, x);
  const ok = (v: Expr) => {
    // A root that makes a denominator zero is not a root.
    try {
      const other = Object.fromEntries([...variables(v)].map((n, i) => [n, 1.3 + i]));
      const gap = value(all, { ...Object.fromEntries([...variables(all)].map((n, i) => [n, 1.3 + i])), ...other, [x]: value(v, other) });
      return Number.isNaN(value(v, other)) || Math.abs(gap) < 1e-6;
    } catch { return false; }
  };
  if (p) {
    const result = polynomial(p, x, steps, has(low, x) || (isZero(right) && same(left, fromPoly(p, x))));
    if (!result) return undefined;
    const kept = result.answer.filter((a) => !has(low, x) || ok(a));
    if (kept.length < result.answer.length) steps.push({ rule: 'reject', math: is(x, result.answer.find((a) => !kept.includes(a))!) });
    return { ...result, answer: kept, note: result.note ?? (kept.length ? undefined : 'none') };
  }
  return joinLogs(all, x, steps, ok) ?? square(all, x, steps, ok, depth) ?? undo(left, right, x, steps, ok);
}

/** Keeps the roots that fit the equation as it was written. */
function keep(answer: Expr[], x: string, steps: MathStep[], ok: (v: Expr) => boolean): Expr[] {
  const kept = answer.filter(ok), lost = answer.find((a) => !kept.includes(a));
  if (lost) steps.push({ rule: 'reject', math: is(x, lost) });
  return kept;
}

/** ln x + ln(x − 1) = ln 2 becomes x(x − 1) = 2. */
function joinLogs(all: Expr, x: string, steps: MathStep[], ok: (v: Expr) => boolean): Solved | undefined {
  const inside: Expr[] = [], rest: Expr[] = [];
  let name = '';
  for (const t of terms(expand(all))) {
    const [c, log] = split(t);
    if (!has(t, x)) rest.push(t);
    else if (log.k === 'fn' && ['ln', 'log'].includes(log.name) && c.d === 1n && (!name || name === log.name)) { name = log.name; inside.push(pow(log.arg, c)); }
    else return undefined;
  }
  if (inside.length < 2) return undefined;
  const joined = mul(...inside), goal = pow(name === 'ln' ? sym('e') : num(10), neg(add(...rest)));
  steps.push({ rule: 'join-logs', math: eqNode(joined, goal) });
  const next = solve(joined, goal, x);
  if (!next) return undefined;
  steps.push(...next.steps);
  const answer = keep(next.answer, x, steps, ok);
  return { answer, steps, note: answer.length ? next.note : 'none' };
}

/** Puts a square root alone, then squares both sides. */
function square(all: Expr, x: string, steps: MathStep[], ok: (v: Expr) => boolean, depth: number): Solved | undefined {
  const list = terms(expand(all));
  const root = list.find((t) => factors(t).some((f) => f.k === 'pow' && isNum(f.exp) && f.exp.d === 2n && has(f.base, x)));
  if (!root || list.length < 2 || depth > 2 || list.some((t) => factors(t).some((f) => has(f, x) && !toPoly(f, x) && !(f.k === 'pow' && isNum(f.exp) && f.exp.d === 2n && toPoly(f.base, x))))) return undefined;
  const rest = neg(add(...list.filter((t) => t !== root)));
  const [l, r] = isNegative(root) ? [neg(root), neg(rest)] : [root, rest];
  if (!has(r, x)) return undefined;
  steps.push({ rule: 'root-alone', math: eqNode(l, r) });
  const [ll, rr] = [expand(pow(l, TWO)), expand(pow(r, TWO))];
  steps.push({ rule: 'square', math: eqNode(ll, rr) });
  const next = solve(ll, rr, x, depth + 1);
  if (!next) return undefined;
  steps.push(...next.steps);
  const answer = keep(next.answer, x, steps, ok);
  return { answer, steps, note: answer.length ? next.note : 'none' };
}

function polynomial(p: Expr[], x: string, steps: MathStep[], shown: boolean): Solved | null {
  const P = (c: Expr[]) => fromPoly(c, x);
  if (p.length === 1) return { answer: [], steps, note: isZero(simplify(p[0]!)) ? 'all' : 'none' };
  if (p.length === 2) {
    const [b, a] = p as [Expr, Expr];
    if (!isZero(b)) steps.push({ rule: 'gather', math: eqNode(mul(a, sym(x)), neg(b)) });
    const plainly = over(neg(b), a), v = has(plainly, 'n') && has(plainly, 'pi') ? expand(plainly) : simplify(plainly);
    if (!isOne(a)) steps.push({ rule: 'divide-by', math: is(x, v) });
    return { answer: [v], steps };
  }
  if (!shown) steps.push({ rule: 'to-zero', math: eqNode(P(p), ZERO) });
  if (allNumbers(p)) {
    const { number, parts } = factorPoly(p);
    const answer: Expr[] = [];
    if (parts.length > 1 || parts[0]!.times > 1) {
      steps.push({ rule: 'factor', math: eqNode(mul(number, ...parts.map((r) => pow(P(r.poly), num(r.times)))), ZERO) });
      if (parts.some((r) => r.poly.length === 2)) steps.push({ rule: 'each-zero', math: eqNode(P(parts.find((r) => r.poly.length === 2)!.poly), ZERO) });
    }
    let note: Note;
    for (const { poly } of parts) {
      if (poly.length === 2) answer.push(over(neg(poly[0]!), poly[1]!));
      else if (poly.length === 3) {
        const two = formula(poly, x, steps);
        answer.push(...two.answer);
        if (two.note && !answer.some(real)) note = two.note;
      } else {
        const hidden = inSquares(poly, x, steps);
        if (hidden) answer.push(...hidden);
        else {
          const roots = byNumber(poly);
          steps.push({ rule: roots.length ? 'by-number' : 'never-zero', math: eqNode(P(poly), ZERO) });
          if (!roots.length) continue;
          answer.push(...roots.map((r) => num(BigInt(Math.round(r * 1e10)), 10n ** 10n)));
          note = 'numeric';
        }
      }
    }
    const reals = answer.filter(real);
    const shownAnswers = reals.length ? reals.sort((a, b) => value(a) - value(b)) : answer;
    return { answer: shownAnswers, steps, note: note ?? (reals.length ? undefined : 'no-real') };
  }
  return p.length === 3 ? formula(p, x, steps) : null;
}

/** The quadratic formula, line by line. */
function formula(p: Expr[], x: string, steps: MathStep[]): Solved {
  const [c, b, a] = p as [Expr, Expr, Expr];
  const inside = simplify(expand(minus(pow(b, TWO), mul(num(4), a, c))));
  steps.push({ rule: 'formula', math: eqNode(sym(x), { k: 'prod', of: [{ k: 'sum', of: [neg(sym('b')), { k: 'fn', name: '±', arg: sqrt({ k: 'sum', of: [pow(sym('b'), TWO), neg(mul(num(4), sym('a'), sym('c')))] }) }] }, { k: 'pow', base: mul(TWO, sym('a')), exp: MINUS }] }) });
  if (allNumbers(p)) steps.push({ rule: 'abc', math: { k: 'sum', of: [is('a', a), is('b', b), is('c', c)] } });
  steps.push({ rule: 'discriminant', math: eqNode({ k: 'sum', of: [pow(sym('b'), TWO), neg(mul(num(4), sym('a'), sym('c')))] }, inside) });
  const half = over(neg(b), mul(TWO, a));
  if (isZero(inside)) return { answer: [simplify(half)], steps };
  const negative = isNum(inside) && inside.n < 0n;
  const rootPart = over(negative ? mul(sqrt(neg(inside)), sym('i')) : sqrt(inside), mul(TWO, a));
  return { answer: [minus(half, rootPart), add(half, rootPart)].map((v) => (isNum(v) ? v : tidy(v))), steps, note: negative ? 'no-real' : undefined };
}
/** (−3 + √5)/2 reads better than −3/2 + √5/2. */
function tidy(e: Expr): Expr {
  if (e.k !== 'sum') return e;
  const [t, b] = together(e);
  // The root goes last, as in −b ± √.
  const rooty = (o: Expr) => (factors(o).some((f) => f.k === 'pow' && isNum(f.exp) && f.exp.d === 2n) ? 1 : 0);
  const top: Expr = { k: 'sum', of: [...terms(t)].sort((p, q) => rooty(p) - rooty(q)) };
  return isOne(b) ? top : { k: 'prod', of: [top, { k: 'pow', base: b, exp: MINUS }] };
}

/** ax⁴ + bx² + c is a quadratic in x². */
function inSquares(p: Expr[], x: string, steps: MathStep[]): Expr[] | null {
  if (p.length !== 5 || !isZero(p[1]!) || !isZero(p[3]!)) return null;
  steps.push({ rule: 'in-squares', math: eqNode(sym('u'), pow(sym(x), TWO)) });
  const { answer } = formula([p[0]!, p[2]!, p[4]!], 'u', steps);
  return answer.filter((u) => real(u) && value(u) >= 0).flatMap((u) => (isZero(u) ? [ZERO] : [neg(sqrt(u)), sqrt(u)]));
}

/** Real roots as decimals: split where the slope turns, then close in. */
function byNumber(p: Expr[]): number[] {
  const c = p.map((v) => value(v));
  const at = (k: number[], v: number) => k.reduceRight((s, q) => s * v + q, 0);
  const roots = (k: number[]): number[] => {
    if (k.length === 2) return [-k[0]! / k[1]!];
    const turns = roots(k.slice(1).map((v, i) => v * (i + 1)));
    const reach = 1 + Math.max(...k.slice(0, -1).map((v) => Math.abs(v / k.at(-1)!)));
    const cuts = [-reach, ...turns.filter((t) => Math.abs(t) < reach), reach], out: number[] = [];
    for (let i = 0; i + 1 < cuts.length; i++) {
      let [a, b] = [cuts[i]!, cuts[i + 1]!];
      const [fa, fb] = [at(k, a), at(k, b)];
      if (Math.abs(fa) < 1e-11 * reach) { out.push(a); continue; }
      if (fa * fb > 0) continue;
      for (let n = 0; n < 200 && b - a > 0; n++) {
        const m = (a + b) / 2;
        if (m === a || m === b) break;
        if (at(k, m) * fa > 0) a = m; else b = m;
      }
      out.push((a + b) / 2);
    }
    return [...new Set(out.map((r) => Math.round(r * 1e12) / 1e12))].sort((q, r) => q - r);
  };
  return roots(c);
}

/** Peels functions off one side: e^(2x) = 5 becomes 2x = ln 5. */
function undo(left: Expr, right: Expr, x: string, steps: MathStep[], ok: (v: Expr) => boolean): Solved | undefined {
  // A quadratic in e^x, sin x and the like.
  const all = minus(left, right), inner = new Map<string, Expr>();
  const walk = (e: Expr): void => {
    if ((e.k === 'fn' || (e.k === 'pow' && (has(e.exp, x) || !toPoly(e, x)))) && has(e, x)) inner.set(key(e), e);
    if (e.k === 'sum' || e.k === 'prod') e.of.forEach(walk);
  };
  walk(expand(all));
  const parts = [...inner.values()].sort((a, b) => key(a).length - key(b).length);
  for (const part of parts) {
    const inU = swap(expand(all), part, sym('u'));
    if (has(inU, x)) continue;
    const p = toPoly(together(inU)[0], 'u');
    if (!p || p.length < 2) continue;
    if (p.length > 2) steps.push({ rule: 'let', math: eqNode(sym('u'), part) });
    const first = polynomial(p, 'u', p.length > 2 ? steps : [], false);
    if (!first) return undefined;
    const answer: Expr[] = [];
    let turns = false;
    for (const u of first.answer.filter(real)) {
      steps.push({ rule: 'undo', math: eqNode(part, u) });
      const back = peel(part, u, x);
      if (!back) { if (first.answer.length === 1 && !(part.k === 'fn')) return { answer: [], steps, note: 'none' }; continue; }
      turns ||= back.turns;
      for (const goal of back.goals) {
        const deeper = solve(back.inside, goal, x);
        if (!deeper) return undefined;
        steps.push(...deeper.steps.map((s) => s));
        answer.push(...deeper.answer.filter((v) => has(v, 'n') || ok(v)));
      }
    }
    const unique = answer.filter((a, i) => answer.findIndex((b) => same(a, b)) === i);
    return { answer: unique, steps, note: unique.length ? undefined : 'none' };
  }
  return undefined;
}
function peel(part: Expr, u: Expr, x: string): { inside: Expr; goals: Expr[]; turns: boolean } | null {
  const v = value(u, { a: 1.3, b: 2.3, c: 3.3 });
  try {
    if (part.k === 'pow') {
      if (!has(part.base, x)) return v > 0 ? { inside: part.exp, goals: [over(fn('ln', u), fn('ln', part.base))], turns: false } : null;
      if (isNum(part.exp)) {
        const even = part.exp.d % 2n === 0n;
        if (even && v < 0) return null;
        return { inside: part.base, goals: [pow(u, pow(part.exp, MINUS))], turns: false };
      }
      return null;
    }
    if (part.k !== 'fn') return null;
    const turn = mul(TWO, sym('n'), sym('pi')), half = mul(sym('n'), sym('pi'));
    switch (part.name) {
      case 'ln': return { inside: part.arg, goals: [pow(sym('e'), u)], turns: false };
      case 'log': return { inside: part.arg, goals: [pow(num(10), u)], turns: false };
      case 'abs': return v < 0 ? null : { inside: part.arg, goals: isZero(u) ? [u] : [neg(u), u], turns: false };
      case 'sin': {
        if (Math.abs(v) > 1) return null;
        const a = fn('asin', u), b = minus(sym('pi'), a);
        return { inside: part.arg, goals: isZero(u) ? [half] : Math.abs(v) === 1 ? [add(a, turn)] : [add(a, turn), add(b, turn)], turns: true };
      }
      case 'cos': {
        if (Math.abs(v) > 1) return null;
        const a = fn('acos', u);
        return { inside: part.arg, goals: isZero(u) ? [add(a, half)] : Math.abs(v) === 1 ? [add(a, turn)] : [add(a, turn), minus(turn, a)], turns: true };
      }
      case 'tan': return { inside: part.arg, goals: [add(fn('atan', u), half)], turns: true };
      case 'asin': case 'acos': case 'atan': return { inside: part.arg, goals: [fn(part.name.slice(1), u)], turns: false };
      default: return null;
    }
  } catch (error) {
    if (error instanceof Undefined) return null;
    throw error;
  }
}

/** Whole numbers, with the first letter positive. */
function tidyRow(r: Expr[]): Expr[] {
  if (!r.every(isNum)) return r;
  const lead = r.findIndex((v) => !isZero(v));
  if (lead < 0) return r;
  // `primitive` makes the last entry positive, so give it the first one last.
  const turned = primitive([...r, r[lead]!])[1];
  return turned.slice(0, -1);
}

/** Two or more straight-line equations, by elimination. */
export function solveSystem(equations: Expr[]): Solved | undefined {
  const names = [...new Set(equations.flatMap((e) => [...variables(e)]))].sort();
  if (!names.length || names.length > 5) return undefined;
  const rows: Expr[][] = [];
  for (const e of equations) {
    if (e.k !== 'eq') return undefined;
    let rest = expand(minus(e.left, e.right));
    const row: Expr[] = [];
    for (const n of names) {
      const p = toPoly(rest, n);
      if (!p || p.length > 2 || (p[1] && !isNum(p[1]))) return undefined;
      row.push(p[1] ?? ZERO);
      rest = p[0]!;
    }
    rows.push([...row, neg(rest)]);
  }
  const steps: MathStep[] = [];
  const line = (r: Expr[]) => eqNode(add(...r.slice(0, -1).map((c, i) => mul(c, sym(names[i]!)))), r.at(-1)!);
  // Elimination, one letter at a time, keeping whole numbers.
  let table = rows.map((r) => tidyRow(r));
  for (let c = 0; c < names.length - 1 && table.length > 1; c++) {
    const pick = table.findIndex((r) => !isZero(r[c]!));
    if (pick < 0) continue;
    const lead = table[pick]!;
    const next = table.filter((_, i) => i !== pick).map((r) => {
      if (isZero(r[c]!)) return r;
      const made = r.map((v, k) => minus(mul(v, lead[c]!), mul(r[c]!, lead[k]!)));
      if (made.every(isZero)) return made;
      const whole = tidyRow(made);
      steps.push({ rule: 'eliminate', math: line(whole) });
      return whole;
    });
    table = next;
  }
  if (table.some((r) => r.slice(0, -1).every(isZero) && !isZero(r.at(-1)!))) return { answer: [], steps, note: 'none' };
  const answer = solveTable(rows.map((r) => [...r]));
  if (!answer) {
    return { answer: [], steps, note: 'all' };
  }
  return { answer: answer.map((v, i) => is(names[i]!, v)), steps };
}
