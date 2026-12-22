import type { MathStep } from '@badda/core';
import { E, ONE, TWO, ZERO, add, fn, fraction, has, key, minus, mul, neg, num, over, pow, sqrt, sym, type Expr } from './expr';
import { toPoly } from './poly';

const D = (of: Expr, by: string): Expr => ({ k: 'diff', of, by });
const eq = (left: Expr, right: Expr): Expr => ({ k: 'eq', left, right });

/** f′(u) for each function. */
const OUTER: Record<string, (u: Expr) => Expr> = {
  sin: (u) => fn('cos', u), cos: (u) => neg(fn('sin', u)), tan: (u) => pow(fn('sec', u), TWO), cot: (u) => neg(pow(fn('csc', u), TWO)),
  sec: (u) => mul(fn('sec', u), fn('tan', u)), csc: (u) => neg(mul(fn('csc', u), fn('cot', u))),
  asin: (u) => over(ONE, sqrt(minus(ONE, pow(u, TWO)))), acos: (u) => neg(over(ONE, sqrt(minus(ONE, pow(u, TWO))))), atan: (u) => over(ONE, add(pow(u, TWO), ONE)),
  sinh: (u) => fn('cosh', u), cosh: (u) => fn('sinh', u), tanh: (u) => minus(ONE, pow(fn('tanh', u), TWO)),
  ln: (u) => over(ONE, u), log: (u) => over(ONE, mul(u, fn('ln', num(10)))), abs: (u) => over(u, fn('abs', u)),
};

/** The derivative. With `steps`, it also writes down each rule it used. */
export function derive(e: Expr, x: string, steps?: MathStep[]): Expr {
  const note = (rule: string, right: Expr) => {
    const math = eq(D(e, x), right);
    if (steps && !steps.some((s) => key(s.math) === key(math))) steps.push({ rule, math });
  };
  /** Left as d/dx, unless it is too easy to be worth a line. */
  const later = (part: Expr) => (!has(part, x) || (toPoly(part, x)?.length ?? 9) <= 2 ? derive(part, x) : D(part, x));
  const X = sym(x);

  if (!has(e, x)) return ZERO;
  if (e.k === 'sym') return ONE;
  if (e.k === 'sum') {
    const moving = e.of.filter((o) => has(o, x));
    if ((toPoly(e, x)?.length ?? 9) > 2) note('sum-rule', add(...moving.map(later)));
    return add(...e.of.map((o) => derive(o, x, steps)));
  }
  if (e.k === 'prod') {
    const still = e.of.filter((f) => !has(f, x)), moving = e.of.filter((f) => has(f, x));
    if (still.length) return mul(...still, derive(mul(...moving), x, steps));
    const [top, low] = fraction(e);
    if (has(low, x) && has(top, x)) {
      const square = pow(low, TWO);
      // Written by hand, so that nothing cancels before it is seen.
      const upper: Expr = { k: 'sum', of: [{ k: 'prod', of: [low, D(top, x)] }, { k: 'prod', of: [num(-1), top, D(low, x)] }] };
      note('quotient-rule', { k: 'prod', of: [upper, pow(low, num(-2))] });
      const [dt, dl] = [derive(top, x, steps), derive(low, x, steps)];
      return over(minus(mul(low, dt), mul(top, dl)), square);
    }
    const [first, rest] = [moving[0]!, mul(...moving.slice(1))];
    note('product-rule', add(mul(first, later(rest)), mul(rest, later(first))));
    return add(mul(first, derive(rest, x, steps)), mul(rest, derive(first, x, steps)));
  }
  if (e.k === 'pow') {
    const { base, exp } = e;
    if (!has(exp, x)) {
      const outer = mul(exp, pow(base, minus(exp, ONE)));
      if (base.k === 'sym') { note('power-rule', outer); return outer; }
      note('chain-power', mul(outer, later(base)));
      return mul(outer, derive(base, x, steps));
    }
    if (!has(base, x)) {
      const grow = key(base) === key(E) ? e : mul(e, fn('ln', base));
      if (key(exp) === key(X)) note('exp-rule', grow);
      else note('chain-exp', mul(grow, later(exp)));
      return mul(grow, derive(exp, x, steps));
    }
    // x^x: write it as e^(x ln x).
    const inner = mul(exp, fn('ln', base));
    note('log-diff', mul(e, D(inner, x)));
    return mul(e, derive(inner, x, steps));
  }
  if (e.k === 'fn') {
    // ln|u| and ln u have the same derivative.
    const arg = e.name === 'ln' && e.arg.k === 'fn' && e.arg.name === 'abs' ? e.arg.arg : e.arg;
    const outer = OUTER[e.name]!(arg);
    if (key(arg) === key(X)) { note('known', outer); return outer; }
    note('chain-rule', mul(outer, later(arg)));
    return mul(outer, derive(arg, x, steps));
  }
  return ZERO;
}

export const eqNode = eq;
export const diffNode = D;
/** a when e is ax + b, or null. */
export function slope(e: Expr, x: string): Expr | null {
  if (!has(e, x)) return null;
  const p = toPoly(e, x);
  return p?.length === 2 ? p[1]! : null;
}
