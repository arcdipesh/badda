import type { MathStep } from '@badda/core';
import { derive, eqNode, slope } from './derive';
import {
  HALF, MINUS, ONE, TWO, TooBig, Undefined, ZERO, add, expand, factors, fn, fraction, has, isInt, isNum, isZero, key, minus, mul, neg, num, over, pow, put, rebuild, same, size, split, sqrt, swap, sym, terms, value, variables, type Expr,
} from './expr';
import { allNumbers, cancel, common, divide, factorPoly, fromPoly, simplify, toPoly, together } from './poly';

interface Found { answer: Expr; steps: MathStep[] }
const I = (of: Expr, by: string): Expr => ({ k: 'int', of, by });
function lnAbs(e: Expr): Expr {
  // A quadratic that never crosses zero needs no bars.
  const x = [...variables(e)], p = x.length === 1 ? toPoly(e, x[0]!) : null;
  if (p?.length === 3) {
    const [c, b, a] = p.map((v) => value(v)) as [number, number, number];
    if (a > 0 && b * b - 4 * a * c < -1e-12) return fn('ln', e);
  }
  return fn('ln', fn('abs', e));
}
const found = (answer: Expr, ...steps: MathStep[]): Found => ({ answer, steps });
const MAX_DEPTH = 9;

/** Positive for every value the letters may take, as far as a quick look can tell. */
const sign = (e: Expr) => Math.sign(value(e, Object.fromEntries([...variables(e)].map((v, i) => [v, 1.3 + i * 0.7]))));

export function integrate(f: Expr, x: string): Found | null {
  const trail = new Set<string>();

  function go(g: Expr, by: string, depth: number): Found | null {
    if (depth > MAX_DEPTH || size(g) > 90) return null;
    const id = `${by} ${key(g)}`;
    if (trail.has(id)) return null;
    trail.add(id);
    try {
      return work(g, by, depth);
    } catch (error) {
      if (error instanceof TooBig || error instanceof Undefined) return null;
      throw error;
    } finally {
      trail.delete(id);
    }
  }

  function work(g: Expr, by: string, depth: number): Found | null {
    const V = sym(by);
    if (!has(g, by)) return found(mul(g, V));
    const say = (rule: string, right: Expr): MathStep => ({ rule, math: eqNode(I(g, by), right) });

    if (g.k === 'prod') {
      const still = g.of.filter((o) => !has(o, by));
      if (still.length) {
        const inner = go(mul(...g.of.filter((o) => has(o, by))), by, depth);
        return inner && { answer: mul(...still, inner.answer), steps: inner.steps };
      }
    }
    if (g.k === 'sum') {
      const parts = g.of.map((o) => go(o, by, depth + 1));
      if (parts.every((p) => p !== null)) {
        const list = parts as Found[];
        const easy = !!toPoly(g, by);
        return found(add(...list.map((p) => p.answer)), say(easy ? 'power-terms' : 'split', easy ? add(...list.map((p) => p.answer)) : add(...g.of.map((o) => { const [c, r] = split(o); return mul(c, I(r, by)); }))), ...(easy ? [] : list.flatMap((p) => p.steps)));
      }
    }
    const direct = table(g, by);
    if (direct) return found(direct.answer, say(direct.rule, direct.answer));

    // Partial fractions first, unless the top is the slope of the bottom.
    const [t, b] = together(g), [tp, bp] = [toPoly(t, by), toPoly(b, by)];
    if (tp && bp && (bp.length > 2 || (bp.length === 2 && tp.length > 1)) && allNumbers(tp) && allNumbers(bp) && has(simplify(over(t, derive(b, by)), by), by)) {
      const result = rational(g, by, depth, say);
      if (result) return result;
    }
    return trigPowers(g, by, depth, say) ?? substitute(g, by, depth, false) ?? byParts(g, by, depth, say) ?? rational(g, by, depth, say) ?? substitute(g, by, depth, true) ?? rewrite(g, by, depth, say);
  }

  /** Integrals worth knowing by heart, of u = ax + b. */
  function table(g: Expr, by: string): { rule: string; answer: Expr } | null {
    const list = factors(g);
    if (g.k === 'sym') return { rule: 'power', answer: over(pow(g, TWO), TWO) };
    if (g.k === 'pow') {
      const a = slope(g.base, by);
      if (a && !has(g.exp, by)) {
        if (same(g.exp, MINUS)) return { rule: 'reciprocal', answer: over(lnAbs(g.base), a) };
        const up = add(g.exp, ONE);
        return { rule: 'power', answer: over(pow(g.base, up), mul(a, up)) };
      }
      const c = slope(g.exp, by);
      if (c && !has(g.base, by)) return { rule: 'exp', answer: over(g, mul(c, fn('ln', g.base))) };
      if (g.base.k === 'fn' && isInt(g.exp)) {
        const k = slope(g.base.arg, by), u = g.base.arg, n = g.exp.n;
        if (k) {
          if ((g.base.name === 'sec' && n === 2n) || (g.base.name === 'cos' && n === -2n)) return { rule: 'known', answer: over(fn('tan', u), k) };
          if ((g.base.name === 'csc' && n === 2n) || (g.base.name === 'sin' && n === -2n)) return { rule: 'known', answer: neg(over(fn('cot', u), k)) };
          if (g.base.name === 'cos' && n === -1n) return { rule: 'known', answer: over(lnAbs(add(fn('sec', u), fn('tan', u))), k) };
          if (g.base.name === 'sin' && n === -1n) return { rule: 'known', answer: neg(over(lnAbs(add(fn('csc', u), fn('cot', u))), k)) };
        }
      }
      if (isNum(g.exp)) return quadratic(g.base, g.exp, by);
    }
    if (g.k === 'fn') {
      const u = g.arg, a = slope(u, by);
      if (!a) return null;
      const KNOWN: Record<string, () => Expr> = {
        sin: () => neg(fn('cos', u)), cos: () => fn('sin', u), tan: () => neg(lnAbs(fn('cos', u))), cot: () => lnAbs(fn('sin', u)),
        sec: () => lnAbs(add(fn('sec', u), fn('tan', u))), csc: () => neg(lnAbs(add(fn('csc', u), fn('cot', u)))), sinh: () => fn('cosh', u), cosh: () => fn('sinh', u), tanh: () => fn('ln', fn('cosh', u)),
      };
      const make = KNOWN[g.name];
      return make ? { rule: 'known', answer: over(make(), a) } : null;
    }
    if (list.length === 2) {
      const [p, q] = list as [Expr, Expr];
      for (const [one, two] of [[p, q], [q, p]] as const) {
        if (one.k === 'fn' && two.k === 'fn' && same(one.arg, two.arg)) {
          const a = slope(one.arg, by);
          if (a && one.name === 'sec' && two.name === 'tan') return { rule: 'known', answer: over(one, a) };
          if (a && one.name === 'csc' && two.name === 'cot') return { rule: 'known', answer: neg(over(one, a)) };
        }
        // tan written as sin/cos.
        if (one.k === 'fn' && two.k === 'pow' && two.base.k === 'fn' && same(two.exp, MINUS) && same(one.arg, two.base.arg)) {
          const a = slope(one.arg, by);
          if (a && one.name === 'sin' && two.base.name === 'cos') return { rule: 'known', answer: neg(over(lnAbs(two.base), a)) };
          if (a && one.name === 'cos' && two.base.name === 'sin') return { rule: 'known', answer: over(lnAbs(two.base), a) };
        }
      }
    }
    return null;
  }

  /** 1/q, 1/√q and √q for a quadratic q, by completing the square. */
  function quadratic(q: Expr, exp: Expr, by: string): { rule: string; answer: Expr } | null {
    const p = toPoly(q, by);
    if (p?.length !== 3 || !isNum(exp)) return null;
    const [c, b, a] = p as [Expr, Expr, Expr];
    const t = add(sym(by), over(b, mul(TWO, a)));
    const k = simplify(minus(over(c, a), over(pow(b, TWO), mul(num(4), pow(a, TWO)))));
    if (isZero(k)) return null;
    const [sk, sa] = [sign(k), sign(a)];
    if (isInt(exp) && exp.n < -1n && exp.n > -7n) {
      // One power less each time.
      const n = -exp.n, Q = add(pow(t, TWO), k), less = quadratic(q, num(1n - n), by);
      if (!less) return null;
      const down = mul(over(num(2n * n - 3n), mul(num(2n * (n - 1n)), k)), over(less.answer, a));
      return { rule: 'reduce-power', answer: add(over(over(t, pow(a, num(n))), mul(num(2n * (n - 1n)), k, pow(Q, num(n - 1n)))), down) };
    }
    if (same(exp, MINUS)) {
      if (sk > 0) { const m = sqrt(k); return { rule: 'arctan', answer: over(fn('atan', over(t, m)), mul(a, m)) }; }
      const m = sqrt(neg(k));
      return { rule: 'log-form', answer: over(lnAbs(over(minus(t, m), add(t, m))), mul(TWO, a, m)) };
    }
    if (same(exp, num(-1, 2))) {
      if (sa > 0) return { rule: 'root-log', answer: over(lnAbs(add(t, sqrt(add(pow(t, TWO), k)))), sqrt(a)) };
      if (sk < 0) return { rule: 'arcsin', answer: over(fn('asin', over(t, sqrt(neg(k)))), sqrt(neg(a))) };
    }
    if (same(exp, HALF)) {
      const rootQ = sqrt(q);
      if (sa > 0) return { rule: 'root-area', answer: add(over(mul(t, rootQ), TWO), mul(over(mul(sqrt(a), k), TWO), lnAbs(add(t, sqrt(add(pow(t, TWO), k)))))) };
      if (sk < 0) return { rule: 'root-area', answer: add(over(mul(t, rootQ), TWO), mul(over(mul(sqrt(neg(a)), neg(k)), TWO), fn('asin', over(t, sqrt(neg(k)))))) };
    }
    return null;
  }

  /** sinᵐ·cosⁿ, products of sines and cosines, and powers of tan and sec. */
  function trigPowers(g: Expr, by: string, depth: number, say: (rule: string, right: Expr) => MathStep): Found | null {
    const list = factors(g).map((f) => {
      const [base, n] = f.k === 'pow' && isInt(f.exp) ? [f.base, Number(f.exp.n)] : [f, 1];
      return base.k === 'fn' && slope(base.arg, by) ? { name: base.name, arg: base.arg, n } : null;
    });
    if (list.some((f) => !f)) return null;
    const all = list as { name: string; arg: Expr; n: number }[];
    const power = (name: string) => all.find((f) => f.name === name)?.n ?? 0;
    const arg = all[0]!.arg;

    if (all.every((f) => same(f.arg, arg))) {
      const a = slope(arg, by)!;
      const u = by === 'u' ? 'w' : 'u', U = sym(u);
      const via = (rule: string, inner: Expr, back: Expr, by_: Expr): Found | null => {
        const result = go(expand(inner), u, depth + 1);
        if (!result) return null;
        const shown = say(rule, by_), told = shown.math.k === 'eq' && same(shown.math.left, shown.math.right);
        return found(put(result.answer, u, back), ...(told ? [] : [shown]), { rule: 'let', math: eqNode(U, back) }, { rule: 'in-u', math: I(expand(inner), u) }, ...result.steps, { rule: 'back', math: put(result.answer, u, back) });
      };
      const [m, n] = [power('sin'), power('cos')];
      if (all.every((f) => ['sin', 'cos'].includes(f.name)) && (m || n)) {
        const S = fn('sin', arg), C = fn('cos', arg);
        if (m > 0 && m % 2 === 1 && (m > 1 || n !== 0)) {
          const swapBack = mul(pow({ k: 'sum', of: [ONE, neg(pow(C, TWO))] }, num((m - 1) / 2)), pow(C, num(n)), S);
          return via(m > 1 ? 'odd-power' : 'spot', mul(MINUS, over(ONE, a), pow(minus(ONE, pow(U, TWO)), num((m - 1) / 2)), pow(U, num(n))), C, I(swapBack, by));
        }
        if (n > 0 && n % 2 === 1 && (n > 1 || m !== 0)) {
          const swapBack = mul(pow({ k: 'sum', of: [ONE, neg(pow(S, TWO))] }, num((n - 1) / 2)), pow(S, num(m)), C);
          return via(n > 1 ? 'odd-power' : 'spot', mul(over(ONE, a), pow(minus(ONE, pow(U, TWO)), num((n - 1) / 2)), pow(U, num(m))), S, I(swapBack, by));
        }
        // sin²/cos² is tan².
        const [up, down, name, under] = m > 0 ? [m, -n, 'tan', 'sec'] : [n, -m, 'cot', 'csc'];
        if (up > 0 && down >= up && depth < MAX_DEPTH) {
          const open = mul(pow(fn(name, arg), num(up)), pow(fn(under, arg), num(down - up))), result = go(open, by, depth + 1);
          if (result) return found(result.answer, say('rewrite', I(open, by)), ...result.steps);
        }
        if (m >= 0 && n >= 0 && m + n >= 2 && m % 2 === 0 && n % 2 === 0) {
          const twice = fn('cos', mul(TWO, arg));
          const lower = mul(pow(over(minus(ONE, twice), TWO), num(m / 2)), pow(over(add(ONE, twice), TWO), num(n / 2)));
          const open = expand(lower), result = go(open, by, depth + 1);
          return result && found(result.answer, say('half-angle', I(open, by)), ...result.steps);
        }
      }
      const [t, s] = [power('tan'), power('sec')];
      if (all.every((f) => ['tan', 'sec'].includes(f.name))) {
        const T = fn('tan', arg), Sec = fn('sec', arg);
        if (s >= 2 && s % 2 === 0) return via('spot', mul(over(ONE, a), pow(add(ONE, pow(U, TWO)), num(s / 2 - 1)), pow(U, num(t))), T, I(mul(pow({ k: 'sum', of: [pow(T, TWO), ONE] }, num(s / 2 - 1)), pow(T, num(t)), pow(Sec, TWO)), by));
        if (t >= 1 && t % 2 === 1 && s >= 1) return via('spot', mul(over(ONE, a), pow(minus(pow(U, TWO), ONE), num((t - 1) / 2)), pow(U, num(s - 1))), Sec, I(mul(pow({ k: 'sum', of: [pow(Sec, TWO), num(-1)] }, num((t - 1) / 2)), pow(Sec, num(s)), T), by));
        if (t >= 2 && s === 0) {
          const open = minus(mul(pow(T, num(t - 2)), pow(Sec, TWO)), pow(T, num(t - 2))), result = go(open, by, depth + 1);
          return result && found(result.answer, say('tan-square', I(open, by)), ...result.steps);
        }
        if (s === 3 && t === 0) {
          const answer = over(add(mul(Sec, T), lnAbs(add(Sec, T))), mul(TWO, a));
          return found(answer, say('known', answer));
        }
      }
      const cot = power('cot');
      if (cot >= 2 && all.length === 1) {
        const C = fn('cot', arg), open = minus(mul(pow(C, num(cot - 2)), pow(fn('csc', arg), TWO)), pow(C, num(cot - 2))), result = go(open, by, depth + 1);
        return result && found(result.answer, say('tan-square', I(open, by)), ...result.steps);
      }
    } else if (all.length === 2 && all.every((f) => f.n === 1 && ['sin', 'cos'].includes(f.name))) {
      const [p, q] = all[0]!.name === 'sin' ? all : [all[1]!, all[0]!];
      const [plus, less] = [expand(add(p!.arg, q!.arg)), expand(minus(p!.arg, q!.arg))];
      const open = over(p!.name === 'sin' && q!.name === 'cos' ? add(fn('sin', plus), fn('sin', less)) : p!.name === 'sin' ? minus(fn('cos', less), fn('cos', plus)) : add(fn('cos', less), fn('cos', plus)), TWO);
      const result = go(expand(open), by, depth + 1);
      return result && found(result.answer, say('product-to-sum', I(expand(open), by)), ...result.steps);
    }
    return null;
  }

  const list = factors;
  /** Looks for an inner part whose derivative is also there. */
  function substitute(g: Expr, by: string, depth: number, straight: boolean): Found | null {
    const inner = new Map<string, Expr>();
    const consider = (e: Expr) => {
      if (has(e, by) && !(e.k === 'sym') && !['num'].includes(e.k)) inner.set(key(e), e);
    };
    const walk = (e: Expr): void => {
      if (e.k === 'fn') { consider(e.arg); consider(e); walk(e.arg); }
      else if (e.k === 'pow') { consider(e.base); if (has(e.exp, by)) { consider(e.exp); consider(e); } else if (isNum(e.exp) && e.base.k === 'sym' && isInt(e.exp)) { for (let n = 2n; n <= 6n; n++) if (e.exp.n !== n && ((e.exp.n + 1n) % n === 0n || e.exp.n % n === 0n)) consider(pow(e.base, num(n))); consider(e); } else if (isNum(e.exp) && !isInt(e.exp)) consider(e); walk(e.base); walk(e.exp); }
      else if (e.k === 'sum' || e.k === 'prod') e.of.forEach(walk);
    };
    walk(g);
    const u = by === 'u' ? 'w' : by === 'w' ? 'z' : 'u', U = sym(u);
    if (by === 'z') return null;
    // Bigger inner parts first: they leave the simplest integral. But u = x² before u = e^(x²).
    const late = (p: Expr) => (p.k === 'pow' && !has(p.base, by) && !slope(p.exp, by) ? 1 : 0);
    const exact = list(g).some((f) => f.k === 'pow' && !has(f.base, by) && !!slope(f.exp, by)) && list(g).some((f) => f.k === 'fn' && ['sin', 'cos'].includes(f.name) && slope(f.arg, by));
    if (exact && !straight) return null;
    for (const part of [...inner.values()].filter((p) => !same(p, g) && !!slope(p, by) === straight).sort((a, b) => late(a) - late(b) || size(b) - size(a))) {
      const slope_ = derive(part, by);
      if (isZero(slope_)) continue;
      const linear = slope(part, by);
      let inU: Expr;
      try {
        let rest = over(g, slope_);
        const [t, b] = fraction(rest);
        if (has(b, by)) rest = cancel(t, b, by);
        inU = swap(rest, part, U);
        if (has(inU, by) && linear) inU = put(inU, by, over(minus(U, put(part, by, ZERO)), linear));
        if (has(inU, by)) {
          // u = x² + 1 also gives x² = u − 1.
          const p = toPoly(part, by);
          const top = p && p.length > 2 && p.slice(1, -1).every(isZero) ? p.length - 1 : 0;
          if (top) inU = swap(inU, pow(sym(by), num(top)), over(minus(U, p![0]!), p![top]!));
        }
      } catch (error) {
        if (error instanceof Undefined || error instanceof TooBig) continue;
        throw error;
      }
      if (has(inU, by) || size(inU) > size(g) * 1.6 + 4) continue;
      const tidy = linear ? expand(inU) : simplify(inU, u);
      const result = go(tidy, u, depth + 1);
      if (!result) continue;
      const answer = put(result.answer, u, part);
      return found(answer,
        { rule: 'let', math: eqNode(U, part) }, { rule: 'du', math: eqNode({ k: 'diff', of: U, by }, slope_) },
        { rule: 'in-u', math: eqNode(I(g, by), I(tidy, u)) }, ...result.steps, { rule: 'back', math: answer });
    }
    return null;
  }

  function byParts(g: Expr, by: string, depth: number, say: (rule: string, right: Expr) => MathStep): Found | null {
    const list = factors(g);
    const base = (f: Expr) => (f.k === 'pow' && isInt(f.exp) && f.exp.n > 0n ? f.base : f);
    const isLog = (f: Expr) => { const b = base(f); return b.k === 'fn' && ['ln', 'log', 'asin', 'acos', 'atan'].includes(b.name); };
    const wave = (f: Expr) => f.k === 'fn' && ['sin', 'cos', 'sinh', 'cosh'].includes(f.name) && !!slope(f.arg, by);
    const grow = (f: Expr) => f.k === 'pow' && !has(f.base, by) && !!slope(f.exp, by);
    const known = (f: Expr) => f.k === 'pow' && f.base.k === 'fn' && ['sec', 'csc'].includes(f.base.name) && same(f.exp, TWO) && !!slope(f.base.arg, by);

    // e^(ax) sin(bx) comes back to itself, so there is a closed form.
    if (list.length === 2) {
      const [e_, w] = grow(list[0]!) ? [list[0]!, list[1]!] : [list[1]!, list[0]!];
      if (grow(e_) && w.k === 'fn' && ['sin', 'cos'].includes(w.name) && wave(w) && e_.k === 'pow') {
        const a = mul(slope(e_.exp, by)!, fn('ln', e_.base)), b = slope(w.arg, by)!;
        const [s, c] = [fn('sin', w.arg), fn('cos', w.arg)];
        const answer = over(mul(e_, w.name === 'sin' ? minus(mul(a, s), mul(b, c)) : add(mul(a, c), mul(b, s))), add(pow(a, TWO), pow(b, TWO)));
        return found(answer, say('parts-twice', answer));
      }
    }
    const rooted = list.find((f) => f.k === 'pow' && isNum(f.exp) && f.exp.d === 2n && toPoly(f.base, by)?.length === 3);
    let first = list.find(isLog);
    const top = rooted && toPoly(over(g, rooted), by);
    // x²/√(1 − x²) is x · x/√(1 − x²).
    if (!first && top && top.length > 2 && isZero(top[0]!)) first = fromPoly(top.slice(1), by);
    if (!first) {
      const poly = mul(...list.filter((f) => toPoly(f, by)));
      const rest = list.filter((f) => !toPoly(f, by));
      if (!has(poly, by) || rest.length !== 1 || !(wave(rest[0]!) || grow(rest[0]!) || known(rest[0]!))) return null;
      first = poly;
    }
    const second = over(g, first);
    const v = go(second, by, depth + 1);
    if (!v) return null;
    const du = derive(first, by), next = simplify(mul(v.answer, du), by);
    const left = go(next, by, depth + 1) ?? go(expand(next), by, depth + 1);
    if (!left) return null;
    const [p, q] = by === 'u' ? ['p', 'q'] : ['u', 'v'];
    return found(minus(mul(first, v.answer), left.answer),
      { rule: 'parts-pick', math: eqNode(sym(p!), first) }, { rule: 'parts-dv', math: eqNode(sym(q!), v.answer) },
      say('parts', { k: 'sum', of: [mul(first, v.answer), neg(mul(split(next)[0], I(split(next)[1], by)))] }), ...left.steps);
  }

  /** Long division, then partial fractions. */
  function rational(g: Expr, by: string, depth: number, say: (rule: string, right: Expr) => MathStep): Found | null {
    const [top, low] = together(g);
    let p = toPoly(top, by), q = toPoly(low, by);
    if (!p || !q || q.length < 2 || !allNumbers(p) || !allNumbers(q)) return null;
    const shared = common(p, q);
    if (shared.length > 1) [p, q] = [divide(p, shared)[0], divide(q, shared)[0]];
    const steps: MathStep[] = [];
    if (p.length >= q.length) {
      const [whole, rest] = divide(p, q);
      const open = add(fromPoly(whole, by), over(fromPoly(rest, by), fromPoly(q, by)));
      if (same(open, g)) return null;
      const result = go(open, by, depth + 1);
      return result && found(result.answer, say('divide', I(open, by)), ...result.steps);
    }
    const { number, parts } = factorPoly(q);
    if (parts.length === 1 && parts[0]!.times > 1 && parts[0]!.poly.length === 3 && p.length <= 2) {
      const [B, A] = [p[0]!, p[1] ?? ZERO], [, b, a] = parts[0]!.poly as [Expr, Expr, Expr], Q = fromPoly(parts[0]!.poly, by), n = parts[0]!.times;
      const half = over(A, mul(TWO, a)), tail = quadratic(Q, num(-n), by);
      if (!tail) return null;
      const answer = over(add(over(mul(half, pow(Q, num(1 - n))), num(1 - n)), mul(minus(B, mul(half, b)), tail.answer)), number);
      return found(answer, say('reduce-power', answer));
    }
    if (parts.length === 1 && parts[0]!.times === 1) {
      // (Ax + B) over one quadratic: a logarithm and an arctangent.
      if (q.length !== 3 || p.length !== 2) return null;
      const [B, A] = p as [Expr, Expr], [, b, a] = q as [Expr, Expr, Expr];
      const Q = fromPoly(q, by), half = over(A, mul(TWO, a)), rest = minus(B, mul(half, b));
      const tail = quadratic(Q, MINUS, by);
      if (!tail) return null;
      const answer = add(mul(half, lnAbs(Q)), mul(rest, tail.answer));
      return found(answer, say('log-arctan', add(mul(half, I(over(fromPoly([b, mul(TWO, a)], by), Q), by)), mul(rest, I(over(ONE, Q), by)))), { rule: 'known', math: answer });
    }
    if (parts.some((r) => r.poly.length > 3)) return null;
    // One unknown for each power of each factor, found by comparing coefficients.
    const slots: { poly: Expr[]; power: number; degree: number }[] = parts.flatMap(({ poly, times }) => Array.from({ length: times }, (_, i) => i + 1).flatMap((power) => (poly.length === 3 ? [1, 0] : [0]).map((degree) => ({ poly, power, degree }))));
    const size_ = q.length - 1;
    const rows = Array.from({ length: size_ }, () => [] as Expr[]);
    for (const slot of slots) {
      const cofactor = mul(number, ...parts.map((r) => pow(fromPoly(r.poly, by), num(r.poly === slot.poly ? r.times - slot.power : r.times))), pow(sym(by), num(slot.degree)));
      const c = toPoly(cofactor, by)!;
      rows.forEach((row, i) => row.push(c[i] ?? ZERO));
    }
    rows.forEach((row, i) => row.push(p![i] ?? ZERO));
    const answers = solveTable(rows);
    if (!answers) return null;
    const pieces = new Map<string, Expr[]>();
    slots.forEach((slot, i) => {
      const id = `${key(fromPoly(slot.poly, by))}^${slot.power}`;
      pieces.set(id, [...(pieces.get(id) ?? [pow(fromPoly(slot.poly, by), num(-slot.power))]), mul(answers[i]!, pow(sym(by), num(slot.degree)))]);
    });
    const open = add(...[...pieces.values()].map(([bottom, ...tops]) => mul(add(...tops), bottom!)));
    if (same(open, g)) return null;
    steps.push(say('partial', I(open, by)));
    const result = go(open, by, depth + 1);
    return result && found(result.answer, ...steps, ...result.steps);
  }

  /** Last try: multiply out, or turn quotients of sines into other forms. */
  function rewrite(g: Expr, by: string, depth: number, say: (rule: string, right: Expr) => MathStep): Found | null {
    const plain = rebuild(g, (e) => (e.k === 'fn' && ['tan', 'cot', 'sec', 'csc'].includes(e.name) ? { tan: () => over(fn('sin', e.arg), fn('cos', e.arg)), cot: () => over(fn('cos', e.arg), fn('sin', e.arg)), sec: () => over(ONE, fn('cos', e.arg)), csc: () => over(ONE, fn('sin', e.arg)) }[e.name as 'tan']!() : undefined));
    const [low, mate] = [lower(g), conjugate(g)];
    for (const [rule, open] of [['rewrite', expand(g)], ['half-angle', expand(low)], ['mate', expand(mate)], ['rewrite', simplify(g, by)], ['rewrite', plain], ['rewrite', expand(plain)]] as [string, Expr][]) {
      if (same(open, g)) continue;
      const result = go(open, by, depth + 2);
      if (result) return found(result.answer, say(rule, I(open, by)), ...result.steps);
    }
    return halfTan(g, by, depth);
  }

  /** t = tan(u/2) turns any fraction of sin u and cos u into a plain fraction. */
  function halfTan(g: Expr, by: string, depth: number): Found | null {
    if (by === 't') return null;
    let angle: Expr | null = null, mixed = false;
    const T = sym('t'), one = add(ONE, pow(T, TWO));
    const inT = rebuild(g, (e) => {
      if (e.k !== 'fn' || !['sin', 'cos'].includes(e.name) || !slope(e.arg, by)) return undefined;
      if (angle && !same(angle, e.arg)) mixed = true;
      angle = e.arg;
      return over(e.name === 'sin' ? mul(TWO, T) : minus(ONE, pow(T, TWO)), one);
    });
    if (!angle || mixed || has(inT, by)) return null;
    const back = fn('tan', over(angle, TWO)), full = over(mul(TWO, inT), mul(slope(angle, by)!, one));
    // Clear the fractions inside fractions.
    const [t, b] = together(rebuild(full, (e) => (e.k === 'pow' && e.base.k === 'sum' && isInt(e.exp) ? pow(over(...together(e.base)), e.exp) : undefined)));
    const tidy = cancel(expand(t), expand(b), 't'), result = go(tidy, 't', depth + 1);
    if (!result) return null;
    const answer = put(result.answer, 't', back);
    return found(answer, { rule: 'half-tan', math: eqNode(T, back) }, { rule: 'in-u', math: eqNode(I(g, by), I(tidy, 't')) }, ...result.steps, { rule: 'back', math: answer });
  }

  /** sin u cos u is ½ sin 2u, and sin² u is ½(1 − cos 2u). */
  function lower(g: Expr): Expr {
    const list = factors(g), power = (f: Expr, name: string) => (f.k === 'fn' && f.name === name ? ONE : f.k === 'pow' && f.base.k === 'fn' && f.base.name === name && isInt(f.exp) ? f.exp : null);
    const arg = (f: Expr) => (f.k === 'fn' ? f.arg : f.k === 'pow' && f.base.k === 'fn' ? f.base.arg : ZERO);
    for (const s of list) {
      const n = power(s, 'sin'), c = n && list.find((o) => { const m = power(o, 'cos'); return m && same(m, n) && same(arg(o), arg(s)); });
      if (n && c) return mul(...list.filter((o) => o !== s && o !== c), pow(over(fn('sin', mul(TWO, arg(s))), TWO), n));
    }
    return mul(...list.map((f) => {
      const [s, c] = [power(f, 'sin'), power(f, 'cos')], n = s ?? c;
      if (!n || !isInt(n) || n.n !== 2n) return f;
      const twice = fn('cos', mul(TWO, arg(f)));
      return over(s ? minus(ONE, twice) : add(ONE, twice), TWO);
    }));
  }
  /** 1/(1 − cos u) is (1 + cos u)/sin² u. */
  function conjugate(g: Expr): Expr {
    return mul(...factors(g).map((f) => {
      if (f.k !== 'pow' || !same(f.exp, MINUS) || f.base.k !== 'sum' || f.base.of.length !== 2) return f;
      const wave = f.base.of.find((o) => { const [c, r] = split(o); return r.k === 'fn' && ['sin', 'cos'].includes(r.name) && isNum(c) && isInt(pow(c, TWO)) && same(pow(c, TWO), ONE); });
      const one = f.base.of.find((o) => isNum(o) && same(pow(o, TWO), ONE));
      if (!wave || !one) return f;
      const r = split(wave)[1];
      if (r.k !== 'fn') return f;
      return mul(minus(one, wave), pow(fn(r.name === 'sin' ? 'cos' : 'sin', r.arg), num(-2)));
    }));
  }

  const result = go(f, x, 0) ?? (() => { const s = simplify(f, x); return same(s, f) ? null : go(s, x, 0); })();
  if (!result) return null;
  const answer = tidyAnswer(result.answer, x);
  return holds(derive(answer, x), f, x) ? { answer, steps: result.steps } : null;
  function tidyAnswer(e: Expr, by: string): Expr {
    const s = add(...terms(expand1(e)).filter((t) => has(t, by)));
    return size(s) <= size(e) + 6 ? s : e;
  }
  function expand1(e: Expr): Expr {
    if (e.k !== 'sum') return e;
    return add(...e.of.map((o) => {
      const [c, r] = split(o), inside = r.k === 'sum' ? expand1(r) : r;
      return inside.k === 'sum' ? add(...inside.of.map((t) => mul(c, t))) : mul(c, inside);
    }));
  }
}

/** Gauss elimination on rows of [coefficients…, right side]. */
export function solveTable(rows: Expr[][]): Expr[] | null {
  const m = rows.map((r) => [...r]), n = m[0]!.length - 1;
  let line = 0;
  for (let c = 0; c < n; c++) {
    const pick = m.findIndex((r, i) => i >= line && !isZero(simplify(r[c]!)));
    if (pick < 0) return null;
    [m[line], m[pick]] = [m[pick]!, m[line]!];
    const lead = m[line]![c]!;
    m[line] = m[line]!.map((v) => over(v, lead));
    m.forEach((r, i) => {
      if (i === line || isZero(r[c]!)) return;
      const share = r[c]!;
      m[i] = r.map((v, k) => expand(minus(v, mul(share, m[line]![k]!))));
    });
    line++;
  }
  return m.slice(line).every((r) => isZero(r[n]!)) ? m.slice(0, n).map((r) => r[n]!) : null;
}

const SPOTS = [0.37, 0.61, 0.83, 1.23, 1.71, 2.3, 3.1, 4.7, 6.3, 9.1, -5.3, -8.7, -0.41, -0.77, -1.6, -2.9];
/** Compares two formulas by value at many places. Badda gives no integral that fails this. */
export function holds(a: Expr, b: Expr, x: string): boolean {
  const others = Object.fromEntries([...new Set([...variables(a), ...variables(b)])].filter((v) => v !== x).map((v, i) => [v, 1.37 + i * 0.59]));
  let checked = 0;
  for (const spot of SPOTS) {
    const [p, q] = [value(a, { ...others, [x]: spot }), value(b, { ...others, [x]: spot })];
    if (!Number.isFinite(q)) continue;
    if (!Number.isFinite(p)) return false;
    if (Math.abs(p - q) > 1e-6 * Math.max(1, Math.abs(p), Math.abs(q))) return false;
    checked++;
  }
  return checked >= 3;
}

/** Area by adaptive Simpson, to check an exact answer or stand in for one. NaN when it does not settle. */
export function area(f: Expr, x: string, from: number, to: number): number {
  const at = (v: number) => value(f, { [x]: v });
  // Endless ranges are folded into a short one.
  if (!Number.isFinite(from) || !Number.isFinite(to)) {
    const g = (t: number) => {
      if (Number.isFinite(from)) return at(from + t / (1 - t)) / (1 - t) ** 2;
      if (Number.isFinite(to)) return at(to - (1 - t) / t) / t ** 2;
      return (at(t / (1 - t * t)) * (1 + t * t)) / (1 - t * t) ** 2;
    };
    return simpson(g, Number.isFinite(from) || Number.isFinite(to) ? 1e-9 : -1 + 1e-9, 1 - 1e-9);
  }
  // Slowing down at both ends tames 1/√x and its like.
  const wide = to - from;
  return simpson((s) => at(from + wide * s * s * (3 - 2 * s)) * wide * 6 * s * (1 - s), 0, 1);
}
function simpson(f: (v: number) => number, from: number, to: number): number {
  let budget = 200_000;
  // An end may be out of reach, as in 1/√x at 0, so step a hair inside.
  const safe = (v: number, side: number) => { const y = f(v); return Number.isFinite(y) ? y : f(v + side * Math.abs(to - from) * 1e-6); };
  const go = (a: number, fa: number, b: number, fb: number, fm: number, whole: number, tolerance: number, depth: number): number => {
    const m = (a + b) / 2, [fl, fr] = [f((a + m) / 2), f((m + b) / 2)];
    const [left, right] = [((m - a) / 6) * (fa + 4 * fl + fm), ((b - m) / 6) * (fm + 4 * fr + fb)];
    const gap = left + right - whole;
    if (--budget < 0) return NaN;
    if (Math.abs(gap) <= 15 * tolerance || depth > 40) return left + right + gap / 15;
    return go(a, fa, m, fm, fl, left, tolerance / 2, depth + 1) + go(m, fm, b, fb, fr, right, tolerance / 2, depth + 1);
  };
  let total = 0;
  const cuts = 16;
  for (let i = 0; i < cuts; i++) {
    const [a, b] = [from + ((to - from) * i) / cuts, from + ((to - from) * (i + 1)) / cuts];
    const [fa, fb, fm] = [safe(a, 1), safe(b, -1), f((a + b) / 2)];
    total += go(a, fa, b, fb, fm, ((b - a) / 6) * (fa + 4 * fm + fb), 1e-10, 0);
  }
  return total;
}
/** Finds a place between the limits where the area grows without end, from the antiderivative F. */
export function blowsUp(f: Expr, F: Expr, x: string, from: number, to: number): boolean {
  const lo = Math.max(Math.min(from, to), -1e3), hi = Math.min(Math.max(from, to), 1e3), n = 4000;
  const size_ = (v: number) => { const y = Math.abs(value(f, { [x]: v })); return Number.isNaN(y) ? 0 : y; };
  const step = (hi - lo) / n, heights = Array.from({ length: n + 1 }, (_, i) => size_(lo + step * i));
  for (let i = 0; i <= n; i++) {
    if (heights[i]! < (heights[i - 1] ?? 0) || heights[i]! < (heights[i + 1] ?? 0) || !(heights[i]! > 5)) continue;
    let [a, b] = [Math.max(lo, lo + step * (i - 1)), Math.min(hi, lo + step * (i + 1))];
    for (let k = 0; k < 90; k++) { const [p, q] = [a + (b - a) * 0.382, a + (b - a) * 0.618]; if (size_(p) > size_(q)) b = q; else a = p; }
    const spot = [lo, hi, lo + step * i, (a + b) / 2].reduce((s, v) => (Math.abs(v - (a + b) / 2) < step * 1e-6 && size_(v) >= size_(s) ? v : s), (a + b) / 2);
    if (size_(spot) < 1e7) continue;
    for (const side of [1, -1]) {
      const at = (gap: number) => value(F, { [x]: spot + side * gap });
      if (spot + side * 1e-4 > hi || spot + side * 1e-4 < lo) continue;
      const [near, mid, far] = [at(1e-8), at(1e-6), at(1e-4)];
      if (Math.abs(near - mid) > 1e-3 && Math.abs(near - mid) > 0.9 * Math.abs(mid - far)) return true;
    }
  }
  return false;
}
