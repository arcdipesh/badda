import type { ArithmeticAnswer, EngineAdapter } from '@badda/core';

type Reason = Extract<ArithmeticAnswer, { ok: false }>['reason'];
class Stop extends Error {
  constructor(readonly reason: Reason) {
    super(reason);
  }
}

/** A whole-number fraction, so 0.1 + 0.2 is exactly 0.3. */
interface Num { n: bigint; d: bigint; exact: boolean }

const PLACES = 12;
const MAX_DIGITS = 2000;

const gcd = (a: bigint, b: bigint): bigint => {
  while (b) [a, b] = [b, a % b];
  return a < 0n ? -a : a;
};
function num(n: bigint, d: bigint, exact = true): Num {
  if (d === 0n) throw new Stop('divide-by-zero');
  if (d < 0n) [n, d] = [-n, -d];
  const g = gcd(n, d) || 1n;
  [n, d] = [n / g, d / g];
  if (n.toString().length + d.toString().length > MAX_DIGITS) throw new Stop('too-big');
  return { n, d, exact };
}
const add = (a: Num, b: Num) => num(a.n * b.d + b.n * a.d, a.d * b.d, a.exact && b.exact);
const neg = (a: Num): Num => ({ ...a, n: -a.n });
const mul = (a: Num, b: Num) => num(a.n * b.n, a.d * b.d, a.exact && b.exact);
const div = (a: Num, b: Num) => num(a.n * b.d, a.d * b.n, a.exact && b.exact);
const HUNDRED = num(100n, 1n);

function intRoot(value: bigint): bigint {
  if (value < 2n) return value;
  let x = 1n << BigInt(Math.ceil(value.toString(2).length / 2));
  for (;;) {
    const next = (x + value / x) >> 1n;
    if (next >= x) return x;
    x = next;
  }
}
function sqrt(a: Num): Num {
  if (a.n < 0n) throw new Stop('no-answer');
  const n = intRoot(a.n), d = intRoot(a.d);
  if (n * n === a.n && d * d === a.d) return num(n, d, a.exact);
  const scale = 10n ** 30n;
  return num(intRoot((a.n * scale * scale) / a.d), scale, false);
}
function power(a: Num, b: Num): Num {
  if (b.n === 1n && b.d === 2n) return sqrt(a);
  if (b.d !== 1n) throw new Stop('no-answer');
  const times = b.n < 0n ? -b.n : b.n;
  const digits = BigInt(Math.max(a.n.toString().length, a.d.toString().length));
  if (a.n !== 0n && a.n * a.n !== a.d * a.d && times * digits > BigInt(MAX_DIGITS)) throw new Stop('too-big');
  if (times > 1_000_000n) return num(times % 2n ? a.n : a.n * a.n, a.d);
  const raised = num(a.n ** times, a.d ** times, a.exact);
  return b.n < 0n ? div(num(1n, 1n), raised) : raised;
}
function factorial(a: Num): Num {
  if (a.d !== 1n || a.n < 0n) throw new Stop('no-answer');
  if (a.n > 700n) throw new Stop('too-big');
  let total = 1n;
  for (let i = 2n; i <= a.n; i++) total *= i;
  return num(total, 1n);
}

function evaluate(text: string): Num {
  const tokens = text.match(/\d+(?:\.\d+)?|\.\d+|sqrt|[-+*/^()%!]|\S/g) ?? [];
  let at = 0;
  const take = (...options: string[]) => (options.includes(tokens[at] ?? '') ? tokens[at++] : undefined);

  function sum(): Num {
    let left = product().value;
    for (let op = take('+', '-'); op; op = take('+', '-')) {
      const right = product();
      // "1200 + 13%" adds 13 percent of 1200, the way every shop calculator does.
      const amount = right.percent ? mul(left, right.value) : right.value;
      left = add(left, op === '+' ? amount : neg(amount));
    }
    return left;
  }
  function product(): { value: Num; percent: boolean } {
    let left = signed();
    for (let op = take('*', '/'); op; op = take('*', '/')) {
      const right = signed().value;
      left = { value: op === '*' ? mul(left.value, right) : div(left.value, right), percent: false };
    }
    return left;
  }
  function signed(): { value: Num; percent: boolean } {
    if (take('-')) {
      const { value, percent } = signed();
      return { value: neg(value), percent };
    }
    take('+');
    const base = suffixed();
    return take('^') ? { value: power(base.value, signed().value), percent: false } : base;
  }
  function suffixed(): { value: Num; percent: boolean } {
    let value = single(), percent = false;
    for (let op = take('%', '!'); op; op = take('%', '!')) {
      percent = op === '%';
      value = percent ? div(value, HUNDRED) : factorial(value);
    }
    return { value, percent };
  }
  function single(): Num {
    if (take('sqrt')) return sqrt(single());
    if (take('(')) {
      const inside = sum();
      if (!take(')')) throw new Stop('syntax');
      return inside;
    }
    const word = tokens[at++] ?? '';
    if (!/^[\d.]/.test(word) || word === '.') throw new Stop('syntax');
    const [whole = '', part = ''] = word.split('.');
    return num(BigInt((whole + part) || '0'), 10n ** BigInt(part.length));
  }

  const answer = sum();
  if (at < tokens.length) throw new Stop('syntax');
  return answer;
}

function present(a: Num): ArithmeticAnswer {
  const scale = 10n ** BigInt(PLACES);
  const size = a.n < 0n ? -a.n : a.n;
  const scaled = (size * scale * 2n + a.d) / (a.d * 2n);
  const digits = scaled.toString().padStart(PLACES + 1, '0');
  const part = digits.slice(-PLACES).replace(/0+$/, '');
  return {
    ok: true,
    decimal: (a.n < 0n && scaled > 0n ? '-' : '') + digits.slice(0, -PLACES) + (part && `.${part}`),
    fraction: a.exact && a.d !== 1n && a.d < 1_000_000n ? `${a.n}/${a.d}` : undefined,
    exact: a.exact && (size * scale) % a.d === 0n,
  };
}

/** Badda's own calculator. Works in whole-number fractions, so nothing is lost to rounding on the way. */
export const exactArithmetic: EngineAdapter<'arithmetic'> = {
  slot: 'arithmetic',
  info: { id: 'exact', version: '1', name: 'Exact fractions', licence: 'Apache-2.0', downloadBytes: 0 },
  supports: () => true,
  load: async () => ({
    async run({ expression }) {
      if (expression.length > 1000) return { ok: false, reason: 'too-big' };
      try {
        return present(evaluate(expression));
      } catch (error) {
        if (error instanceof Stop) return { ok: false, reason: error.reason };
        throw error;
      }
    },
  }),
};
