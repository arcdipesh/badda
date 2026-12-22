import {
  MINUS, ONE, TooBig, ZERO, add, expand, factors, fraction, has, isInt, isNum, isOne, isZero, key, minus, mul, neg, num, over, pow, rebuild, same, size, split, sym, terms, type Expr,
} from './expr';

/** Coefficients from the constant up, or null when `e` is not a polynomial in x. */
export function toPoly(e: Expr, x: string): Expr[] | null {
  const out: Expr[] = [];
  let open: Expr;
  try { open = expand(e); } catch (error) { if (error instanceof TooBig) return null; throw error; }
  for (const term of terms(open)) {
    let degree = 0;
    const rest: Expr[] = [];
    for (const f of factors(term)) {
      if (!has(f, x)) rest.push(f);
      else if (f.k === 'sym') degree += 1;
      else if (f.k === 'pow' && f.base.k === 'sym' && isInt(f.exp) && f.exp.n > 0n && f.exp.n < 200n) degree += Number(f.exp.n);
      else return null;
    }
    while (out.length <= degree) out.push(ZERO);
    out[degree] = add(out[degree]!, mul(...rest));
  }
  return trim(out);
}
export function trim(p: Expr[]): Expr[] {
  const out = [...p];
  while (out.length > 1 && isZero(out.at(-1)!)) out.pop();
  return out.length ? out : [ZERO];
}
export const fromPoly = (p: Expr[], x: string): Expr => add(...p.map((c, i) => mul(c, pow(sym(x), num(i)))));
export const allNumbers = (p: Expr[]) => p.every(isNum);

/** Long division: [quotient, remainder]. */
export function divide(a: Expr[], b: Expr[]): [Expr[], Expr[]] {
  let rest = trim(a);
  const low = trim(b), lead = low.at(-1)!, out: Expr[] = Array.from({ length: Math.max(1, rest.length - low.length + 1) }, () => ZERO);
  while (rest.length >= low.length && !(rest.length === 1 && isZero(rest[0]!))) {
    const shift = rest.length - low.length, c = over(rest.at(-1)!, lead);
    out[shift] = c;
    const next = rest.map((r, i) => (i >= shift ? expand(minus(r, mul(c, low[i - shift]!))) : r));
    next.pop();
    rest = trim(next.length ? next : [ZERO]);
    if (shift === 0) break;
  }
  return [trim(out), rest];
}
const nothing = (p: Expr[]) => p.length === 1 && isZero(p[0]!);
export function common(a: Expr[], b: Expr[]): Expr[] {
  let [p, q] = [trim(a), trim(b)];
  while (!nothing(q)) [p, q] = [q, divide(p, q)[1]];
  return p.map((c) => over(c, p.at(-1)!));
}

/** Takes the common number out, leaving whole coefficients with a positive lead. */
export function primitive(p: Expr[]): [Expr, Expr[]] {
  const nums = p.filter(isNum);
  const g = (a: bigint, b: bigint): bigint => (b ? g(b, a % b) : a < 0n ? -a : a);
  const low = nums.reduce((m, c) => (m * c.d) / g(m, c.d), 1n);
  let top = nums.reduce((m, c) => g(m, (c.n * low) / c.d), 0n) || 1n;
  if (nums.at(-1)!.n < 0n) top = -top;
  const c = num(top, low);
  return [c, p.map((v) => over(v, c))];
}
export const at = (p: Expr[], x: Expr): Expr => p.reduceRight((sum, c) => add(mul(sum, x), c), ZERO as Expr);

function divisors(n: bigint): bigint[] {
  const size_ = n < 0n ? -n : n;
  if (size_ > 10n ** 12n) return [1n];
  const out: bigint[] = [];
  for (let i = 1n; i * i <= size_ && i < 100_000n; i++) if (size_ % i === 0n) { out.push(i); if (i * i !== size_) out.push(size_ / i); }
  return out.sort((a, b) => (a < b ? -1 : 1));
}

/** Splits a polynomial with number coefficients into its smallest rational factors. */
export function factorPoly(p: Expr[]): { number: Expr; parts: { poly: Expr[]; times: number }[] } {
  const [number, whole] = primitive(trim(p));
  const parts: { poly: Expr[]; times: number }[] = [];
  let left = whole;
  const put = (poly: Expr[]) => {
    const old = parts.find((q) => q.poly.length === poly.length && q.poly.every((c, i) => same(c, poly[i]!)));
    if (old) old.times++;
    else parts.push({ poly, times: 1 });
  };
  while (left.length > 1 && isZero(left[0]!)) { put([ZERO, ONE]); left = left.slice(1); }
  search: while (left.length > 2) {
    const [first, lead] = [left[0]!, left.at(-1)!];
    if (!isInt(first) || !isInt(lead)) break;
    for (const q of divisors(lead.n)) {
      for (const t of divisors(first.n)) {
        for (const r of [t, -t]) {
          if (!isZero(at(left, num(r, q)))) continue;
          const poly = primitive([num(-r, q), ONE])[1];
          put(poly);
          left = primitive(divide(left, poly)[0])[1];
          continue search;
        }
      }
    }
    if (left.length === 5) {
      const pair = twoQuadratics(left);
      if (pair) { pair.forEach(put); left = [ONE]; }
    }
    break;
  }
  if (left.length > 1) put(left);
  return { number, parts };
}
/** (ax² + bx + c)(dx² + ex + f) with whole numbers, by trying the divisors. */
function twoQuadratics(p: Expr[]): [Expr[], Expr[]] | null {
  const [c0, c1, c2, c3, c4] = p.map((c) => (isInt(c) ? c.n : 0n)) as [bigint, bigint, bigint, bigint, bigint];
  for (const a of divisors(c4)) {
    const d = c4 / a;
    for (const t of divisors(c0)) {
      for (const c of [t, -t]) {
        const f = c0 / c;
        for (let b = -60n; b <= 60n; b++) {
          // a·e + b·d = c3
          if ((c3 - b * d) % a) continue;
          const e = (c3 - b * d) / a;
          if (b * f + c * e === c1 && a * f + b * e + c * d === c2) return [[num(c), num(b), num(a)], [num(f), num(e), num(d)]];
        }
      }
    }
  }
  return null;
}

/** One fraction over one line. */
export function together(e: Expr): [Expr, Expr] {
  if (e.k !== 'sum') return fraction(e.k === 'prod' ? mul(...e.of.map((o) => (o.k === 'sum' ? over(...together(o)) : o))) : e);
  const parts = e.of.map((o) => fraction(o));
  const low = new Map<string, [Expr, Expr]>();
  let number = 1n;
  const g = (a: bigint, b: bigint): bigint => (b ? g(b, a % b) : a);
  for (const [, d] of parts) {
    for (const f of factors(d)) {
      if (isNum(f)) { number = (number * f.n) / g(number, f.n); continue; }
      const [base, exp] = f.k === 'pow' && isNum(f.exp) ? [f.base, f.exp] : [f, ONE];
      const old = low.get(key(base));
      if (!old || (isNum(old[1]) && Number(exp.k === 'num' ? exp.n : 1n) / Number(exp.k === 'num' ? exp.d : 1n) > Number(old[1].n) / Number(old[1].d))) low.set(key(base), [base, exp]);
    }
  }
  const bottom = mul(num(number), ...[...low.values()].map(([b, x]) => pow(b, x)));
  return [add(...parts.map(([t, d]) => mul(t, over(bottom, d)))), bottom];
}

/** Cancels what top and bottom share. */
export function cancel(top: Expr, bottom: Expr, x: string): Expr {
  const [a, b] = [top, bottom].map((side) => {
    const poly: Expr[] = [], other: Expr[] = [];
    for (const f of factors(side)) (toPoly(f, x) ? poly : other).push(f);
    return { poly: mul(...poly), other: mul(...other) };
  }) as [{ poly: Expr; other: Expr }, { poly: Expr; other: Expr }];
  const p = toPoly(a.poly, x), q = toPoly(b.poly, x);
  if (p && q && q.length > 1 && allNumbers(p) && allNumbers(q)) {
    const shared = common(p, q);
    if (shared.length > 1) {
      const [np, nq] = [fromPoly(divide(p, shared)[0], x), fromPoly(divide(q, shared)[0], x)];
      return over(mul(np, a.other), mul(nq, b.other));
    }
  }
  return over(mul(a.poly, a.other), mul(b.poly, b.other));
}

/** sin² + cos² = 1, and its relatives. */
function pythagoras(e: Expr): Expr {
  return rebuild(e, (p) => {
    if (p.k !== 'sum') return undefined;
    for (const one of p.of) {
      const [c, r] = split(one);
      const f = factors(r).find((o) => o.k === 'pow' && isInt(o.exp) && o.exp.n === 2n && o.base.k === 'fn' && o.base.name === 'sin');
      if (f?.k !== 'pow' || f.base.k !== 'fn') continue;
      const rest = mul(c, ...factors(r).filter((o) => o !== f));
      const mate = key(mul(rest, pow({ k: 'fn', name: 'cos', arg: f.base.arg }, num(2))));
      const other = p.of.find((o) => key(o) === mate);
      if (other) return pythagoras(add(rest, ...p.of.filter((o) => o !== one && o !== other)));
      // 1 − sin² is cos².
      const plain = p.of.find((o) => same(o, neg(rest)));
      if (plain) return pythagoras(add(mul(neg(rest), pow({ k: 'fn', name: 'cos', arg: f.base.arg }, num(2))), ...p.of.filter((o) => o !== one && o !== plain)));
    }
    return undefined;
  });
}

/** The shortest of several equal forms. */
export function simplify(e: Expr, x = 'x'): Expr {
  const tries: Expr[] = [e];
  const attempt = (make: () => Expr) => {
    try { tries.push(make()); } catch (error) { if (!(error instanceof TooBig)) throw error; }
  };
  attempt(() => pythagoras(e));
  attempt(() => pythagoras(expand(e)));
  attempt(() => { const [t, b] = together(e); return cancel(expand(t), b, x); });
  attempt(() => { const [t, b] = together(pythagoras(expand(e))); return cancel(expand(t), expand(b), x); });
  attempt(() => common_(tries.reduce((s, t) => (size(t) < size(s) ? t : s))));
  const last = tries.pop()!, best = tries.reduce((s, t) => (size(t) < size(s) ? t : s));
  // Taking a common factor out must be worth it.
  return size(last) < size(best) - 1.5 ? last : best;
}
/** x·a + x·b is x(a + b), when that is shorter. */
export function common_(e: Expr): Expr {
  if (e.k !== 'sum') return e.k === 'prod' ? mul(...e.of.map(common_)) : e;
  let shared = factors(e.of[0]!).filter((f) => !isNum(f)).map((f): [Expr, Expr] => (f.k === 'pow' && isNum(f.exp) ? [f.base, f.exp] : [f, ONE]));
  for (const term of e.of.slice(1)) {
    const mine = new Map(factors(term).map((f) => (f.k === 'pow' && isNum(f.exp) ? [key(f.base), f.exp] : [key(f), ONE])));
    shared = shared.flatMap(([b, x]): [Expr, Expr][] => {
      const y = mine.get(key(b));
      if (!y || !isNum(y) || !isNum(x)) return [];
      return [[b, Number(x.n) / Number(x.d) < Number(y.n) / Number(y.d) ? x : y]];
    });
  }
  const outside = mul(...shared.map(([b, x]) => pow(b, x)));
  const numbers = e.of.map((t) => split(t)[0]);
  const c = primitive(numbers)[0];
  const pull = mul(c, outside);
  if (isOne(pull) || same(pull, MINUS)) return e;
  return mul(pull, add(...e.of.map((t) => over(t, pull))));
}
