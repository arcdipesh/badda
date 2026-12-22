import type { MathNode } from '@badda/core';

export type Expr = MathNode;
type Num = Extract<Expr, { k: 'num' }>;

/** Thrown when a value does not exist, such as 1/0 or ln 0. */
export class Undefined extends Error {}
/** Thrown when numbers or formulas grow past what is useful. */
export class TooBig extends Error {}

const gcd = (a: bigint, b: bigint): bigint => {
  while (b) [a, b] = [b, a % b];
  return a < 0n ? -a : a;
};
const big = (n: bigint) => (n < 0n ? -n : n);

export function num(n: bigint | number, d: bigint | number = 1n): Num {
  let top = BigInt(n), low = BigInt(d);
  if (low === 0n) throw new Undefined('division by zero');
  if (low < 0n) [top, low] = [-top, -low];
  const g = gcd(top, low) || 1n;
  if (big(top).toString().length > 400) throw new TooBig();
  return { k: 'num', n: top / g, d: low / g };
}
export const ZERO = num(0), ONE = num(1), TWO = num(2), MINUS = num(-1), HALF = num(1, 2);
export const sym = (name: string): Expr => ({ k: 'sym', name });
export const E = sym('e'), PI = sym('pi'), INF = sym('inf');
const CONSTANTS = new Set(['e', 'pi', 'i', 'inf']);

export const isNum = (e: Expr): e is Num => e.k === 'num';
export const isInt = (e: Expr): e is Num & { d: 1n } => e.k === 'num' && e.d === 1n;
export const isZero = (e: Expr) => e.k === 'num' && e.n === 0n;
export const isOne = (e: Expr) => e.k === 'num' && e.n === 1n && e.d === 1n;
export const isNegative = (e: Expr): boolean => (e.k === 'num' ? e.n < 0n : e.k === 'prod' ? isNegative(e.of[0]!) : e.k === 'sum' ? e.of.every(isNegative) : false);
const addNum = (a: Num, b: Num) => num(a.n * b.d + b.n * a.d, a.d * b.d);
const mulNum = (a: Num, b: Num) => num(a.n * b.n, a.d * b.d);

const keys = new WeakMap<object, string>();
/** The same text for the same formula, whatever order it was written in. */
export function key(e: Expr): string {
  let text = keys.get(e);
  if (text === undefined) {
    switch (e.k) {
      case 'num': text = e.d === 1n ? `${e.n}` : `${e.n}/${e.d}`; break;
      case 'sym': text = e.name; break;
      case 'sum': text = `(+ ${e.of.map(key).sort().join(' ')})`; break;
      case 'prod': text = `(* ${e.of.map(key).sort().join(' ')})`; break;
      case 'pow': text = `(^ ${key(e.base)} ${key(e.exp)})`; break;
      case 'fn': text = `(${e.name} ${key(e.arg)})`; break;
      case 'eq': text = `(= ${key(e.left)} ${key(e.right)})`; break;
      case 'diff': text = `(D${e.by} ${key(e.of)})`; break;
      case 'int': text = `(I${e.by} ${key(e.of)} ${e.from ? key(e.from) : ''} ${e.to ? key(e.to) : ''})`; break;
      case 'lim': text = `(L${e.by} ${key(e.of)} ${key(e.to)})`; break;
      case 'between': text = `(B ${key(e.of)} ${key(e.from)} ${key(e.to)})`; break;
    }
    keys.set(e, text);
  }
  return text;
}
export const same = (a: Expr, b: Expr) => key(a) === key(b);

export function has(e: Expr, x: string): boolean {
  switch (e.k) {
    case 'num': return false;
    case 'sym': return e.name === x;
    case 'sum': case 'prod': return e.of.some((o) => has(o, x));
    case 'pow': return has(e.base, x) || has(e.exp, x);
    case 'fn': return has(e.arg, x);
    case 'eq': return has(e.left, x) || has(e.right, x);
    default: return has(e.of, x);
  }
}
export function variables(e: Expr, found = new Set<string>()): Set<string> {
  if (e.k === 'sym') { if (!CONSTANTS.has(e.name)) found.add(e.name); }
  else if (e.k === 'sum' || e.k === 'prod') e.of.forEach((o) => variables(o, found));
  else if (e.k === 'pow') { variables(e.base, found); variables(e.exp, found); }
  else if (e.k === 'fn') variables(e.arg, found);
  else if (e.k === 'eq') { variables(e.left, found); variables(e.right, found); }
  return found;
}
export function size(e: Expr): number {
  switch (e.k) {
    case 'num': return e.d === 1n ? 1 : 1.5;
    case 'sym': return 1;
    case 'sum': case 'prod': return e.of.reduce((s, o) => s + size(o), 0.5);
    case 'pow': return size(e.base) + size(e.exp) + (isNegative(e.exp) ? 0.2 : 0);
    case 'fn': return size(e.arg) + 1;
    default: return 5;
  }
}

/* ---- building, always in tidy form ---- */

/** 6x becomes [6, x]. */
export function split(e: Expr): [Num, Expr] {
  if (isNum(e)) return [e, ONE];
  if (e.k === 'prod' && isNum(e.of[0]!)) return [e.of[0], e.of.length === 2 ? e.of[1]! : { k: 'prod', of: e.of.slice(1) }];
  return [ONE, e];
}
function rank(e: Expr): number {
  if (e.k === 'sym') return CONSTANTS.has(e.name) ? 0 : 1;
  if (e.k === 'pow') return isNum(e.exp) ? (rank(e.base) * Number(e.exp.n)) / Number(e.exp.d) : rank(e.exp) ? 0.4 : 0;
  if (e.k === 'prod') return e.of.reduce((s, o) => s + rank(o), 0);
  if (e.k === 'sum') return Math.max(...e.of.map(rank));
  if (e.k === 'num') return 0;
  return rank2(e);
}
const rank2 = (e: Expr) => (variables(e).size || !['fn', 'pow'].includes(e.k) ? 0.5 : 0);
const compare = (a: Expr, b: Expr) => rank(b) - rank(a) || (isNegative(a) ? 1 : 0) - (isNegative(b) ? 1 : 0) || (isNum(b) ? 1 : 0) - (isNum(a) ? 1 : 0) || (key(a) < key(b) ? -1 : 1);
/** Inside a product: numbers, surds, constants, powers of letters, then functions and brackets. */
const place = (e: Expr): number => (e.k === 'num' ? 0 : !variables(e).size && e.k !== 'diff' && e.k !== 'int' ? 1 : e.k === 'sym' ? 2 : e.k === 'pow' ? (!variables(e.base).size ? 2.5 : e.base.k === 'sym' && !CONSTANTS.has(e.base.name) ? 2 : place(e.base) === 2 ? 3 : Math.max(3, place(e.base))) : e.k === 'sum' ? 3 : 4);
/** sin before cos, and sec before tan, as in books. */
const WAVES = ['sin', 'cos', 'sec', 'tan', 'csc', 'cot'];
const waveOrder = (e: Expr): number => (e.k === 'fn' ? WAVES.indexOf(e.name) : e.k === 'pow' ? waveOrder(e.base) : -1);
const inProduct = (a: Expr, b: Expr) => place(a) - place(b) || (a.k === 'sum' && b.k === 'sum' ? rank(a) - rank(b) : waveOrder(a) - waveOrder(b)) || (key(a) < key(b) ? -1 : 1);

export function add(...items: Expr[]): Expr {
  const terms = new Map<string, [Num, Expr]>();
  let infinite: Expr | null = null;
  const put = (e: Expr) => {
    if (e.k === 'sum') return e.of.forEach(put);
    const [c, rest] = split(e);
    if (rest.k === 'sym' && rest.name === 'inf') infinite = e;
    const old = terms.get(key(rest));
    terms.set(key(rest), [old ? addNum(old[0], c) : c, rest]);
  };
  items.forEach(put);
  if (infinite && terms.size > 0 && [...terms.values()].every(([, r]) => !variables(r).size)) return infinite;
  const list = [...terms.values()].filter(([c]) => c.n !== 0n).map(([c, rest]) => (isOne(rest) ? c : isOne(c) ? rest : mul(c, rest)));
  if (!list.length) return ZERO;
  if (list.length === 1) return list[0]!;
  list.sort(compare);
  // 4 − x² reads better than −x² + 4.
  if (list.length === 2 && isNegative(list[0]!) && !isNegative(list[1]!)) list.reverse();
  return { k: 'sum', of: list };
}

export function mul(...items: Expr[]): Expr {
  let c = ONE;
  const powers = new Map<string, [Expr, Expr[]]>();
  const put = (e: Expr): void => {
    if (isNum(e)) c = mulNum(c, e);
    else if (e.k === 'prod') e.of.forEach(put);
    else {
      const [base, exp] = e.k === 'pow' ? [e.base, e.exp] : [e, ONE];
      const old = powers.get(key(base));
      if (old) old[1].push(exp);
      else powers.set(key(base), [base, [exp]]);
    }
  };
  items.forEach(put);
  if (c.n === 0n) return ZERO;
  let out: Expr[] = [];
  const surds = new Map<string, [bigint, Expr]>();
  for (const [base, exps] of powers.values()) {
    const made = exps.length === 1 ? (isOne(exps[0]!) ? base : { k: 'pow' as const, base, exp: exps[0]! }) : pow(base, add(...exps));
    const parts = made.k === 'prod' ? made.of : [made];
    for (const p of parts) {
      if (isNum(p)) c = mulNum(c, p);
      else if (p.k === 'pow' && isInt(p.base) && p.base.n > 0n && isNum(p.exp)) {
        // √2 · √3 is √6.
        const old = surds.get(key(p.exp));
        surds.set(key(p.exp), [(old?.[0] ?? 1n) * p.base.n, p.exp]);
      } else out.push(p);
    }
  }
  for (const [n, exp] of surds.values()) {
    const joined = root(n, exp as Num);
    for (const p of joined.k === 'prod' ? joined.of : [joined]) {
      if (isNum(p)) c = mulNum(c, p);
      else out.push(p);
    }
  }
  out = out.filter((o) => !isOne(o));
  if (!out.length) return c;
  out.sort(inProduct);
  // 2(x + 1) stays as it is, but a lone minus goes inside.
  if (out.length === 1 && out[0]!.k === 'sum' && c.n === -1n && c.d === 1n) return add(...out[0]!.of.map((o) => mul(MINUS, o)));
  // −(−2x + 3)y is (2x − 3)y.
  if (c.n < 0n) {
    const i = out.findIndex((o) => o.k === 'sum' && o.of.filter(isNegative).length * 2 >= o.of.length);
    const inside = out[i];
    if (inside?.k === 'sum') { out[i] = add(...inside.of.map((o) => mul(MINUS, o))); c = mulNum(c, MINUS); }
  }
  if (!isOne(c)) out.unshift(c);
  return out.length === 1 ? out[0]! : { k: 'prod', of: out };
}
export const neg = (e: Expr) => mul(MINUS, e);
export const minus = (a: Expr, b: Expr) => add(a, neg(b));
export const over = (a: Expr, b: Expr) => mul(a, pow(b, MINUS));
export const sqrt = (e: Expr) => pow(e, HALF);

export function pow(base: Expr, exp: Expr): Expr {
  if (isZero(exp)) return ONE;
  if (isOne(exp) || isOne(base)) return base;
  if (isNum(base)) {
    if (base.n === 0n) {
      if (isNegative(exp)) throw new Undefined('division by zero');
      return isNum(exp) ? ZERO : { k: 'pow', base, exp };
    }
    if (isInt(exp)) {
      const times = big(exp.n);
      if (times * BigInt(Math.max(base.n.toString().length, base.d.toString().length)) > 400n) return { k: 'pow', base, exp };
      const up = num(base.n ** times, base.d ** times);
      return exp.n > 0n ? up : num(up.d, up.n);
    }
    if (isNum(exp)) {
      if (base.n < 0n) {
        if (exp.d % 2n === 0n) return { k: 'pow', base, exp };
        const flipped = pow(num(-base.n, base.d), exp);
        return exp.n % 2n === 0n ? flipped : neg(flipped);
      }
      return base.d === 1n ? root(base.n, exp) : mul(root(base.n, exp), root(base.d, num(-exp.n, exp.d)));
    }
  }
  if (base.k === 'sym' && base.name === 'e') {
    if (exp.k === 'fn' && exp.name === 'ln') return exp.arg;
    if (exp.k === 'prod') {
      const log = exp.of.find((o) => o.k === 'fn' && o.name === 'ln');
      if (log?.k === 'fn') return pow(log.arg, mul(...exp.of.filter((o) => o !== log)));
    }
  }
  if (isNum(base) && base.n === 10n && base.d === 1n && exp.k === 'fn' && exp.name === 'log') return exp.arg;
  if (base.k === 'pow') {
    const inner = base.base;
    const positive = (inner.k === 'sym' && (inner.name === 'e' || inner.name === 'pi')) || (isNum(inner) && inner.n > 0n);
    if (isInt(exp) || positive) return pow(inner, mul(base.exp, exp));
    // √(x²) is |x|.
    if (isNum(base.exp) && isNum(exp) && isInt(base.exp) && base.exp.n % 2n === 0n) return pow(fn('abs', inner), mul(base.exp, exp));
  }
  if (base.k === 'prod') {
    if (isInt(exp)) return mul(...base.of.map((o) => pow(o, exp)));
    const [c, rest] = split(base);
    if (c.n > 0n && !isOne(c)) return mul(pow(c, exp), pow(rest, exp));
  }
  if (base.k === 'fn' && base.name === 'abs' && isInt(exp) && exp.n % 2n === 0n) return pow(base.arg, exp);
  return { k: 'pow', base, exp };
}

/** n to a fraction, with every whole root taken out: √12 is 2√3 and 1/√2 is √2/2. */
function root(n: bigint, exp: Num): Expr {
  if (n === 1n) return ONE;
  let whole = exp.n / exp.d;
  if (exp.n < 0n && whole * exp.d !== exp.n) whole -= 1n;
  const part = num(exp.n - whole * exp.d, exp.d);
  const outside = pow(num(n), num(whole)) as Num;
  if (part.n === 0n) return outside;
  let taken = 1n, left = 1n, rest = n;
  for (let p = 2n; p * p <= rest && p < 5000n; p++) {
    let count = 0n;
    while (rest % p === 0n) { rest /= p; count++; }
    // p^(count·part): move whole powers outside.
    const total = count * part.n;
    taken *= p ** (total / part.d);
    const remains = total % part.d;
    if (remains) {
      if (remains % part.n) return mul(outside, { k: 'pow', base: num(n), exp: part });
      left *= p ** (remains / part.n);
    }
  }
  left *= rest;
  const c = mulNum(outside, num(taken));
  if (left === 1n) return c;
  const surd: Expr = { k: 'pow', base: num(left), exp: part };
  return isOne(c) ? surd : { k: 'prod', of: [c, surd] };
}

/** Never negative and never zero, whatever real number the letters are. */
export function positive(e: Expr): boolean {
  if (e.k === 'num') return e.n > 0n;
  if (e.k === 'sym') return e.name === 'e' || e.name === 'pi';
  if (e.k === 'pow') return positive(e.base);
  if (e.k === 'fn') return e.name === 'cosh';
  if (e.k === 'prod') return e.of.every(positive);
  return e.k === 'sum' && e.of.every((o) => positive(o) || square(o)) && e.of.some(positive);
}
const square = (e: Expr): boolean => (e.k === 'pow' && isInt(e.exp) && e.exp.n % 2n === 0n) || (e.k === 'prod' && e.of.every((o) => positive(o) || square(o))) || (e.k === 'fn' && e.name === 'abs');
/** 8 is 2³. */
function perfect(n: bigint): [bigint, bigint] {
  if (n < 4n || n > 10n ** 15n) return [n, 1n];
  for (let k = 50; k > 1; k--) {
    const m = BigInt(Math.round(Number(n) ** (1 / k)));
    if (m > 1n && m ** BigInt(k) === n) return [m, BigInt(k)];
  }
  return [n, 1n];
}

const ODD = new Set(['sin', 'tan', 'cot', 'csc', 'asin', 'atan', 'sinh', 'tanh']);
const EVEN = new Set(['cos', 'sec', 'cosh', 'abs']);
/** sin of 0, 30, 45, 60 and 90 degrees. */
const SINES: Record<string, () => Expr> = { '0': () => ZERO, '1/6': () => HALF, '1/4': () => over(sqrt(TWO), TWO), '1/3': () => over(sqrt(num(3)), TWO), '1/2': () => ONE };

export function fn(name: string, arg: Expr): Expr {
  if (name === 'exp') return pow(E, arg);
  if (name === 'sqrt') return sqrt(arg);
  if (name === 'cbrt') return pow(arg, num(1, 3));
  if (isNegative(arg)) {
    if (ODD.has(name)) return neg(fn(name, neg(arg)));
    if (EVEN.has(name)) return fn(name, neg(arg));
    if (name === 'acos') return minus(PI, fn('acos', neg(arg)));
  }
  if (name === 'abs') {
    if (isNum(arg) || positive(arg)) return arg;
    if (!variables(arg).size) { const v = value(arg); if (Number.isFinite(v)) return v < 0 ? neg(arg) : arg; }
    if (arg.k === 'prod' && isNum(arg.of[0]!)) return mul(arg.of[0], fn('abs', split(arg)[1]));
    if (arg.k === 'pow' && ((arg.base.k === 'sym' && arg.base.name === 'e') || (isInt(arg.exp) && arg.exp.n % 2n === 0n))) return arg;
    if (arg.k === 'fn' && ['abs', 'cosh'].includes(arg.name)) return arg;
  }
  if (name === 'ln' || name === 'log') {
    if (isZero(arg)) throw new Undefined('ln 0');
    if (isOne(arg)) return ZERO;
    if (name === 'ln') {
      if (arg.k === 'sym' && arg.name === 'e') return ONE;
      if (arg.k === 'pow' && arg.base.k === 'sym' && arg.base.name === 'e') return arg.exp;
      if (isInt(arg)) { const [m, k] = perfect(arg.n); if (k > 1n) return mul(num(k), fn('ln', num(m))); }
      if (isNum(arg) && arg.n === 1n) return neg(fn('ln', num(arg.d)));
      if (arg.k === 'pow' && isNum(arg.base) && isNum(arg.exp)) return mul(arg.exp, fn('ln', arg.base));
    } else if (isNum(arg)) {
      const text = arg.n === 1n ? `${arg.d}` : arg.d === 1n ? `${arg.n}` : '';
      if (/^10+$/.test(text)) return num(arg.n === 1n ? 1 - text.length : text.length - 1);
    }
  }
  const turn = isZero(arg) ? ZERO : arg.k === 'sym' && arg.name === 'pi' ? ONE : arg.k === 'prod' && arg.of.length === 2 && isNum(arg.of[0]!) && same(arg.of[1]!, PI) ? arg.of[0]! : null;
  if (turn && isNum(turn) && ['sin', 'cos', 'tan', 'cot', 'sec', 'csc'].includes(name)) {
    const sine = (r: Num): Expr | null => {
      // Into one turn, then into the first quarter.
      let n = ((r.n % (2n * r.d)) + 2n * r.d) % (2n * r.d), sign = false;
      if (n >= r.d) { n -= r.d; sign = true; }
      if (2n * n > r.d) n = r.d - n;
      const exact = SINES[key(num(n, r.d))];
      return exact ? (sign ? neg(exact()) : exact()) : null;
    };
    const s = sine(turn), c = sine(addNum(turn, HALF));
    if (s && c) return { sin: () => s, cos: () => c, tan: () => over(s, c), cot: () => over(c, s), sec: () => over(ONE, c), csc: () => over(ONE, s) }[name]!();
  }
  if (name === 'sinh' || name === 'tanh') { if (isZero(arg)) return ZERO; }
  if (name === 'cosh' && isZero(arg)) return ONE;
  if (['asin', 'acos', 'atan'].includes(name) && !variables(arg).size) {
    for (const [r, make] of Object.entries({ ...SINES })) {
      const [n, d] = r.split('/');
      const angle = mul(num(BigInt(n!), BigInt(d ?? 1)), PI);
      if (name !== 'atan' && same(make(), arg)) return name === 'asin' ? angle : minus(over(PI, TWO), angle);
      if (name === 'atan' && r !== '1/2' && same(fn('tan', angle), arg)) return angle;
    }
  }
  return { k: 'fn', name, arg };
}

/* ---- using ---- */

const MATH: Record<string, (v: number) => number> = {
  sin: Math.sin, cos: Math.cos, tan: Math.tan, cot: (v) => 1 / Math.tan(v), sec: (v) => 1 / Math.cos(v), csc: (v) => 1 / Math.sin(v),
  asin: Math.asin, acos: Math.acos, atan: Math.atan, sinh: Math.sinh, cosh: Math.cosh, tanh: Math.tanh, ln: Math.log, log: Math.log10, abs: Math.abs,
};
/** A decimal value, NaN when there is none. */
export function value(e: Expr, at: Record<string, number> = {}): number {
  switch (e.k) {
    case 'num': return Number(e.n) / Number(e.d);
    case 'sym': return e.name in at ? at[e.name]! : e.name === 'e' ? Math.E : e.name === 'pi' ? Math.PI : e.name === 'inf' ? Infinity : NaN;
    case 'sum': return e.of.reduce((s, o) => s + value(o, at), 0);
    case 'prod': return e.of.reduce((s, o) => s * value(o, at), 1);
    case 'pow': {
      const b = value(e.base, at), x = value(e.exp, at);
      if (b < 0 && isNum(e.exp) && e.exp.d % 2n === 1n && e.exp.d > 1n) return (e.exp.n % 2n === 0n ? 1 : -1) * Math.pow(-b, x);
      return Math.pow(b, x);
    }
    case 'fn': return MATH[e.name]?.(value(e.arg, at)) ?? NaN;
    default: return NaN;
  }
}

/** Rebuilds a formula with some parts changed. */
export function rebuild(e: Expr, change: (part: Expr) => Expr | undefined): Expr {
  const changed = change(e);
  if (changed) return changed;
  const next = (o: Expr) => rebuild(o, change);
  switch (e.k) {
    case 'sum': return add(...e.of.map(next));
    case 'prod': return mul(...e.of.map(next));
    case 'pow': return pow(next(e.base), next(e.exp));
    case 'fn': return fn(e.name, next(e.arg));
    case 'eq': return { ...e, left: next(e.left), right: next(e.right) };
    default: return e;
  }
}
export const put = (e: Expr, x: string, by: Expr) => rebuild(e, (p) => (p.k === 'sym' && p.name === x ? by : undefined));

/** Swaps a whole part for a letter, seeing x² inside x⁴ and e^x inside e^(2x). */
export function swap(e: Expr, part: Expr, by: Expr): Expr {
  const target = key(part);
  return rebuild(e, (p) => {
    if (key(p) === target) return by;
    if (part.k === 'pow' && p.k === 'pow' && same(p.base, part.base)) {
      const [c1, r1] = split(p.exp), [c2, r2] = split(part.exp);
      if (same(r1, r2)) {
        const times = num(c1.n * c2.d, c1.d * c2.n);
        if (times.d === 1n) return pow(by, times);
      }
    }
    return undefined;
  });
}

export const factors = (e: Expr): Expr[] => (e.k === 'prod' ? e.of : [e]);
export const terms = (e: Expr): Expr[] => (e.k === 'sum' ? e.of : [e]);

/** Top and bottom of a fraction. */
export function fraction(e: Expr): [Expr, Expr] {
  const top: Expr[] = [], low: Expr[] = [];
  for (const f of factors(e)) {
    if (isNum(f)) { top.push(num(f.n)); low.push(num(f.d)); }
    else if (f.k === 'pow' && isNegative(f.exp) && !(f.base.k === 'sym' && f.base.name === 'e')) low.push(pow(f.base, neg(f.exp)));
    else top.push(f);
  }
  return [mul(...top), mul(...low)];
}

/** Expressions never change, so each power is multiplied out once. Null is one that grew too big. */
const opened = new WeakMap<Expr, Expr | null>();
export function expand(e: Expr): Expr {
  if (e.k !== 'pow') return open(e);
  const known = opened.get(e);
  if (known === null) throw new TooBig();
  if (known) return known;
  try {
    const out = open(e);
    opened.set(e, out);
    return out;
  } catch (error) {
    if (error instanceof TooBig) opened.set(e, null);
    throw error;
  }
}
function open(e: Expr): Expr {
  if (e.k === 'sum') return add(...e.of.map(expand));
  if (e.k === 'fn') return fn(e.name, expand(e.arg));
  if (e.k === 'pow') {
    const base = expand(e.base), exp = expand(e.exp);
    if (base.k === 'sum' && isInt(exp) && exp.n > 1n && exp.n <= 16n) {
      let out: Expr = base;
      for (let i = 1n; i < exp.n; i++) out = times(out, base);
      return out;
    }
    return pow(base, exp);
  }
  if (e.k === 'prod') return e.of.map(expand).reduce(times);
  return e;
}
function times(a: Expr, b: Expr): Expr {
  const x = terms(a), y = terms(b);
  if (x.length * y.length > 3000) throw new TooBig();
  return x.length * y.length === 1 ? mul(a, b) : add(...x.flatMap((p) => y.map((q) => mul(p, q))));
}
