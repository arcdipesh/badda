import type { MathNode } from './contracts';

const ONE: MathNode = { k: 'num', n: 1n, d: 1n };
const isOne = (e: MathNode) => e.k === 'num' && e.n === 1n && e.d === 1n;
const negative = (e: MathNode): boolean => (e.k === 'num' ? e.n < 0n : e.k === 'prod' && negative(e.of[0]!));
const product = (of: MathNode[]): MathNode => (of.length === 0 ? ONE : of.length === 1 ? of[0]! : { k: 'prod', of });

/** How a product or power is written by hand: its sign, what goes above the line and what goes below. */
export function asFraction(e: MathNode): { minus: boolean; top: MathNode; low: MathNode | null } {
  let minus = false;
  const top: MathNode[] = [], low: MathNode[] = [];
  for (const f of e.k === 'prod' ? e.of : [e]) {
    if (f.k === 'num') {
      if (f.n < 0n) minus = !minus;
      const n = f.n < 0n ? -f.n : f.n;
      if (n !== 1n) top.push({ k: 'num', n, d: 1n });
      if (f.d !== 1n) low.push({ k: 'num', n: f.d, d: 1n });
    } else if (f.k === 'pow' && negative(f.exp) && !(f.base.k === 'sym' && f.base.name === 'e')) {
      const exp = flip(f.exp);
      low.push(isOne(exp) ? f.base : { ...f, exp });
    } else top.push(f);
  }
  return { minus, top: product(top), low: low.length ? product(low) : null };
}
function flip(e: MathNode): MathNode {
  if (e.k === 'num') return { k: 'num', n: -e.n, d: e.d };
  if (e.k !== 'prod') return e;
  const first = flip(e.of[0]!);
  return isOne(first) ? product(e.of.slice(1)) : { k: 'prod', of: [first, ...e.of.slice(1)] };
}
/** Is it written with a minus in front? */
export const startsWithMinus = (e: MathNode) => (e.k === 'num' || e.k === 'prod') && asFraction(e).minus;
export const withoutMinus = (e: MathNode): MathNode => flip(e);

/** A formula in plain keyboard text, for copying and for screen readers. */
export function mathText(e: MathNode): string {
  const level = (n: MathNode) => (n.k === 'sum' || n.k === 'eq' ? 0 : n.k === 'prod' || (n.k === 'num' && (n.d !== 1n || n.n < 0n)) || (n.k === 'pow' && asFraction(n).low) ? 1 : n.k === 'pow' ? 2 : 3);
  const wrap = (n: MathNode, least: number) => (level(n) < least ? `(${mathText(n)})` : mathText(n));
  switch (e.k) {
    case 'num': return e.d === 1n ? `${e.n}` : `${e.n}/${e.d}`;
    case 'sym': return e.name === 'inf' ? 'infinity' : e.name;
    case 'sum': return e.of.map((o, i) => (startsWithMinus(o) ? `${i ? ' - ' : '-'}${wrap(withoutMinus(o), 1)}` : `${i ? ' + ' : ''}${mathText(o)}`)).join('');
    case 'pow':
      if (e.exp.k === 'num' && e.exp.n === 1n && e.exp.d === 2n) return `sqrt(${mathText(e.base)})`;
      if (!asFraction(e).low) return `${wrap(e.base, 3)}^${wrap(e.exp, 3)}`;
    // falls through
    case 'prod': {
      const { minus, top, low } = asFraction(e);
      const above = top.k === 'prod' ? top.of.map((o) => wrap(o, 2)).join('*') : wrap(top, low || minus ? 1 : 0);
      return `${minus ? '-' : ''}${above}${low ? `/${low.k === 'prod' ? `(${mathText(low)})` : wrap(low, 2)}` : ''}`;
    }
    case 'fn': return e.name === '±' ? `± ${mathText(e.arg)}` : `${e.name}(${mathText(e.arg)})`;
    case 'eq': return `${mathText(e.left)} = ${mathText(e.right)}`;
    case 'diff': return `d/d${e.by} (${mathText(e.of)})`;
    case 'int': return `integral${e.from && e.to ? ` from ${mathText(e.from)} to ${mathText(e.to)}` : ''} of ${mathText(e.of)} d${e.by}`;
    case 'lim': return `limit of ${mathText(e.of)} as ${e.by} -> ${mathText(e.to)}`;
    case 'between': return `[${mathText(e.of)}] from ${mathText(e.from)} to ${mathText(e.to)}`;
  }
}
