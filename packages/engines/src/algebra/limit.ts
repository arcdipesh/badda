import type { MathStep } from '@badda/core';
import { derive, eqNode } from './derive';
import {
  E, HALF, INF, MINUS, ONE, PI, Undefined, ZERO, add, expand, factors, fn, has, isNegative, isNum, isZero, key, mul, neg, num, over, pow, rebuild, same, split, terms, value, type Expr,
} from './expr';
import { allNumbers, cancel, common, common_, simplify, toPoly, together } from './poly';

const isInf = (e: Expr) => key(e) === 'inf' || key(e) === key(neg(INF));
const minusInf = neg(INF);
const undecided = 'undecided';
type Limit = Expr | typeof undecided;

const L = (of: Expr, by: string, to: Expr): Expr => ({ k: 'lim', of, by, to });

/** Values close to the point, from each side that exists. */
function near(e: Expr, x: string, to: Expr): { side: number; far: number; close: number }[] {
  const goal = value(to);
  const spots = Number.isFinite(goal) ? [1, -1].map((s) => [goal + s * 1e-3, goal + s * 1e-5]) : [[1e3, 1e6].map((v) => v * Math.sign(goal))];
  return spots.map(([a, b], i) => ({ side: i ? -1 : 1, far: value(e, { [x]: a! }), close: value(e, { [x]: b! }) })).filter((s) => !Number.isNaN(s.close));
}

export interface LimitFound { answer: Expr | null; steps: MathStep[] }

/** The limit, null when there is none, or undefined when Badda cannot tell. */
export function limit(f: Expr, x: string, to: Expr): LimitFound | undefined {
  const steps: MathStep[] = [];
  // Only the sides where the whole formula has a value: x ln x has no left side at 0.
  const open = near(f, x, to).map((s) => s.side);
  const beside = (e: Expr) => near(e, x, to).filter((s) => open.includes(s.side));
  const answer = go(f, 0);
  if (answer === undecided) {
    // |x|/x: each side settles, but on different numbers.
    const sides = near(f, x, to), settled = sides.filter((s) => Math.abs(s.close - s.far) < 1e-2), grown = sides.filter((s) => Math.abs(s.close) > 1e6 && (Math.abs(s.close) > 50 * Math.abs(s.far) || !Number.isFinite(s.close)));
    if (sides.length < 2 || !(settled.length === 2 ? Math.abs(sides[0]!.close - sides[1]!.close) > 0.1 : settled.length === 1 && grown.length === 1)) return undefined;
    return { answer: null, steps: [{ rule: 'two-sides', math: L(f, x, to) }] };
  }

  // Never give an answer that the numbers do not back up.
  const sides = near(f, x, to);
  if (!sides.length) return undefined;
  const agrees = (goal: number, { far, close }: { far: number; close: number }) => (Number.isFinite(goal)
    ? Math.abs(close - goal) < 0.02 * Math.max(1, Math.abs(goal)) && Math.abs(close - goal) <= Math.abs(far - goal) + 1e-4
    : Math.sign(close) === Math.sign(goal) && (Math.abs(close) > Math.abs(far) * 1.05 || (Math.abs(close) > 1e3 && Math.abs(close) >= Math.abs(far) * 0.999)));
  if (answer === null) return { answer, steps };
  const goal = value(answer);
  if (sides.every((s) => agrees(goal, s))) return { answer, steps };
  // The two sides go different ways.
  if (sides.length === 2 && sides.some((s) => agrees(goal, s))) return { answer: null, steps };
  return undefined;

  function go(e: Expr, depth: number): Limit | null {
    if (depth > 9) return undecided;
    const direct = safely(() => plain(e));
    if (direct === null) {
      steps.push({ rule: 'swings', math: L(e, x, to) });
      return null;
    }
    if (direct !== undecided) {
      steps.push({ rule: has(e, x) ? (isInf(direct) ? 'grows' : swinging(e) ? 'squeeze' : 'put-in') : 'constant', math: eqNode(L(e, x, to), direct) });
      return direct;
    }
    const say = (rule: string, next: Expr) => steps.push({ rule, math: eqNode(L(e, x, to), L(next, x, to)) });

    // 1^∞, 0^0 and ∞^0.
    if (e.k === 'pow' && has(e.exp, x) && !same(e.base, E)) {
      const inner = mul(e.exp, fn('ln', e.base));
      steps.push({ rule: 'power-form', math: eqNode(L(e, x, to), pow(E, L(inner, x, to))) });
      const up = go(inner, depth + 1);
      if (up === undecided || up === null) return up;
      const back = isInf(up) ? (isNegative(up) ? ZERO : INF) : pow(E, up);
      steps.push({ rule: 'power-back', math: eqNode(L(e, x, to), back) });
      return back;
    }
    // A sum of parts that each settle.
    if (e.k === 'sum') {
      const before = steps.length, parts = e.of.map((o) => go(o, depth + 1));
      if (parts.every((p) => p !== undecided && p !== null && !isInf(p))) return add(...(parts as Expr[]));
      steps.length = before;
      const joined = oneLog(e);
      if (joined) { say('one-log', joined); return go(joined, depth + 1); }
    }
    if (e.k === 'prod' && e.of.length === 2 && !has(e.of[0]!, x) && e.of[1]!.k === 'fn') {
      const before = steps.length, inner = go(e.of[1]!, depth + 1);
      if (inner !== undecided && inner !== null && !isInf(inner)) return mul(e.of[0]!, inner);
      steps.length = before;
    }
    if (e.k === 'fn' && has(e.arg, x)) {
      const before = steps.length, inner = go(e.arg, depth + 1);
      const v = inner === undecided || inner === null || isInf(inner) ? undecided : safely(() => fn(e.name, inner));
      if (v !== undecided && v !== null && Math.abs(value(v)) < 1e12) {
        steps.push({ rule: 'put-in', math: eqNode(L(e, x, to), v) });
        return v;
      }
      steps.length = before;
    }
    // tan 90° has no value, but sin and cos do.
    const plainTrig = rebuild(e, (q) => (q.k === 'fn' && ['tan', 'cot', 'sec', 'csc'].includes(q.name) && has(q, x) && safely(() => plain(q)) === undecided
      ? { tan: () => over(fn('sin', q.arg), fn('cos', q.arg)), cot: () => over(fn('cos', q.arg), fn('sin', q.arg)), sec: () => over(ONE, fn('cos', q.arg)), csc: () => over(ONE, fn('sin', q.arg)) }[q.name as 'tan']!() : undefined));
    if (!same(plainTrig, e)) { say('sin-cos', plainTrig); return go(plainTrig, depth + 1); }
    const [t0, b0] = together(e);
    let [top, low] = [expand(t0), b0];
    // √a − √b: multiply by √a + √b.
    const rooty = [top, low].find((s) => s.k === 'sum' && s.of.length === 2 && s.of.some((o) => factors(o).some((q) => q.k === 'pow' && same(q.exp, HALF) && has(q, x))) && unsettled(s));
    if (rooty?.k === 'sum' && depth < 4) {
      const mate = add(rooty.of[0]!, neg(rooty.of[1]!)), square = simplify(expand(add(pow(rooty.of[0]!, num(2)), neg(pow(rooty.of[1]!, num(2))))), x);
      const next = rooty === top ? cancel(square, mul(low, mate), x) : cancel(mul(top, mate), square, x);
      if (!same(next, e)) { say('conjugate', next); return go(next, depth + 1); }
    }
    if (isInf(to)) {
      // √(x² + x) is x√(1 + 1/x) when x is large.
      const X: Expr = { k: 'sym', name: x };
      const pulled = (side: Expr) => common_(rebuild(side, (q) => {
        const inside = q.k === 'pow' && isNum(q.exp) && q.exp.d === 2n && toPoly(q.base, x);
        if (q.k !== 'pow' || !isNum(q.exp) || !inside || inside.length < 3 || inside.length % 2 === 0) return undefined;
        const m = (inside.length - 1) / 2, outside = pow(X, num(BigInt(m) * q.exp.n));
        return mul(isNegative(to) && m % 2 === 1 ? neg(outside) : outside, pow(expand(mul(q.base, pow(X, num(-2 * m)))), q.exp));
      }));
      const [t, b] = [pulled(top), pulled(low)];
      if (!same(t, common_(top)) || !same(b, common_(low))) {
        const next = over(t, b);
        if (!same(next, e) && safely(() => plain(next)) !== undecided) { say('pull-out', next); return go(next, depth + 1); }
      }
    }
    if (top.k === 'sum' && has(low, x)) {
      const next = expand(over(top, low));
      if (!same(next, e) && isInf(to) && next.k === 'sum' && next.of.some((o) => swinging(o)) && safely(() => plain(next)) !== undecided) { say('split', next); return go(next, depth + 1); }
    }
    if (!has(low, x)) {
      // 0 · ∞: put one factor underneath.
      const list = factors(e);
      const ends = (q: Expr) => { const v = safely(() => plain(q)); return v !== undecided && v !== null && (isZero(v) || isInf(v)); };
      const flip = list.find((q) => q.k === 'pow' && has(q.exp, x) && ends(q)) ?? list.find((q) => q.k !== 'fn' && ends(q)) ?? list.find(ends);
      if (!flip || list.length < 2) return undecided;
      [top, low] = [over(e, flip), pow(flip, MINUS)];
      const shown = { k: 'prod' as const, of: [top, { k: 'pow' as const, base: low, exp: MINUS }] };
      say('as-quotient', shown);
    }
    const [p, q] = [toPoly(top, x), toPoly(low, x)];
    if (p && q && allNumbers(p) && allNumbers(q)) {
      if (isInf(to)) {
        const degree = Math.max(q.length - 1, 0);
        const scaled = (c: Expr[]) => add(...c.map((v, i) => mul(v, pow({ k: 'sym', name: x }, num(i - degree)))));
        steps.push({ rule: 'highest-power', math: eqNode(L(e, x, to), L({ k: 'prod', of: [scaled(p), { k: 'pow', base: scaled(q), exp: MINUS }] }, x, to)) });
        if (p.length < q.length) return ZERO;
        const lead = over(p.at(-1)!, q.at(-1)!);
        if (p.length === q.length) return lead;
        const odd = (p.length - q.length) % 2 === 1 && isNegative(to);
        return (value(lead) > 0) !== odd ? INF : minusInf;
      }
      if (common(p, q).length > 1) {
        const next = cancel(top, low, x);
        say('cancel', next);
        return go(next, depth + 1);
      }
    }
    const [a, b] = [safely(() => plain(top)), safely(() => plain(low))];
    if (a === undecided || b === undecided || a === null || b === null) return undecided;
    if ((isZero(a) && isZero(b)) || (isInf(a) && isInf(b))) {
      const next = simplify(over(derive(top, x), derive(low, x)), x);
      say(isZero(a) ? 'lhopital-0' : 'lhopital-inf', next);
      return go(next, depth + 1);
    }
    if (isZero(b) && !isInf(a)) {
      // Something over nothing: both sides decide.
      const sides_ = beside(e);
      const signs = new Set(sides_.map((s) => Math.sign(s.close)));
      if (!sides_.length) return undecided;
      const out = signs.size === 1 ? (signs.has(1) ? INF : minusInf) : null;
      steps.push({ rule: out ? 'grows' : 'two-sides', math: out ? eqNode(L(e, x, to), out) : L(e, x, to) });
      return out;
    }
    return undecided;
  }

  /** ln|x| − ln|x + 1| is ln|x/(x + 1)|. */
  function oneLog(e: Expr): Expr | null {
    const list = terms(e).map((t) => split(t)), first = list[0]![0];
    const inside: Expr[] = [];
    for (const [c, log] of list) {
      const times = over(c, first);
      if (log.k !== 'fn' || log.name !== 'ln' || !isNum(times) || times.d !== 1n) return null;
      inside.push(pow(log.arg.k === 'fn' && log.arg.name === 'abs' ? log.arg.arg : log.arg, times));
    }
    return mul(first, fn('ln', fn('abs', mul(...inside))));
  }
  function unsettled(e: Expr): boolean {
    const v = safely(() => plain(e));
    return v === undecided || (v !== null && isZero(v));
  }
  function safely(make: () => Limit | null): Limit | null {
    try { return make(); } catch (error) { if (error instanceof Undefined) return undecided; throw error; }
  }

  function swing(e: Expr): boolean {
    if (e.k === 'sum' || e.k === 'prod') return e.of.some(swing) && e.of.every((o) => !has(o, x) || swing(o));
    return (e.k === 'fn' && ['sin', 'cos'].includes(e.name)) || (e.k === 'pow' && isNum(e.exp) && !isNegative(e.exp) && swing(e.base));
  }
  function swinging(e: Expr): boolean {
    return e.k === 'prod' && e.of.some((o) => swing(o) && safely(() => plain(o)) === null);
  }

  /** The limit of each part, put together, when nothing stands in the way. */
  function plain(e: Expr): Limit | null {
    if (!has(e, x)) return e;
    if (e.k === 'sym') return to;
    if (e.k === 'sum') {
      const parts = e.of.map(plain);
      if (parts.some((p) => p === undecided)) return undecided;
      if (parts.includes(null)) return null;
      const list = parts as Expr[], infinite = list.filter(isInf);
      if (!infinite.length) return add(...list);
      return infinite.every((i) => same(i, infinite[0]!)) ? infinite[0]! : undecided;
    }
    if (e.k === 'prod') {
      const parts = e.of.map((o) => { const v = plain(o); return v; });
      if (parts.some((p) => p === undecided)) return undecided;
      if (parts.includes(null)) {
        // sin x never passes 1, so sin x times nothing is nothing.
        const rest = parts.filter((p) => p !== null) as Expr[];
        if (!e.of.every((o, i) => parts[i] !== null || swing(o)) || rest.some(isInf)) return undecided;
        return rest.some(isZero) ? ZERO : null;
      }
      const list = parts as Expr[];
      if (!list.some(isInf)) return mul(...list);
      if (list.some(isZero)) return undecided;
      return list.reduce((s, p) => s * Math.sign(value(p)), 1) > 0 ? INF : minusInf;
    }
    if (e.k === 'pow') {
      const [b, n] = [plain(e.base), plain(e.exp)];
      if (b === undecided || n === undecided || b === null || n === null) return undecided;
      if (isInf(n)) {
        if (isInf(b)) return isNegative(n) ? ZERO : isNegative(b) ? undecided : INF;
        const v = value(b);
        if (!(v > 0) || v === 1) return undecided;
        return v > 1 === !isNegative(n) ? INF : ZERO;
      }
      if (isInf(b)) {
        if (has(e.exp, x) && isZero(n)) return undecided;
        if (isNegative(n)) return ZERO;
        if (!isNegative(b)) return INF;
        return isNum(n) && n.d === 1n ? (n.n % 2n === 0n ? INF : minusInf) : undecided;
      }
      if (isZero(b)) {
        if (has(e.exp, x) && !(value(n) > 0)) return undecided;
        if (isNegative(n)) {
          const sides_ = beside(e), signs = new Set(sides_.map((s) => Math.sign(s.close)));
          return signs.size === 1 ? (signs.has(1) ? INF : minusInf) : undecided;
        }
      }
      return pow(b, n);
    }
    if (e.k === 'fn') {
      const a = safely(() => plain(e.arg));
      if (a === undecided && swing(e)) {
        const sides = beside(e.arg);
        if (sides.length && sides.every((s) => Math.abs(s.close) > 9e4 && Math.abs(s.close) > 10 * Math.abs(s.far))) return null;
      }
      if (a === undecided || a === null) return a;
      if (isInf(a)) {
        const down = isNegative(a);
        switch (e.name) {
          case 'ln': case 'log': return down ? undecided : INF;
          case 'atan': return down ? neg(over(PI, num(2))) : over(PI, num(2));
          case 'abs': case 'cosh': return INF;
          case 'sinh': return a;
          case 'tanh': return down ? MINUS : ONE;
          default: return ['sin', 'cos', 'tan', 'cot', 'sec', 'csc'].includes(e.name) ? null : undecided;
        }
      }
      if (['ln', 'log'].includes(e.name) && isZero(a)) return minusInf;
      try {
        const v = fn(e.name, a);
        return Number.isFinite(value(v)) || terms(v).some((t) => has(t, x)) || Number.isNaN(value(a)) ? v : undecided;
      } catch (error) {
        if (error instanceof Undefined) return undecided;
        throw error;
      }
    }
    return undecided;
  }
}
export { isInf };
