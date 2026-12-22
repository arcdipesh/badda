import type { EngineAdapter, MathNode, MatrixAnswer, MatrixGrid, MatrixStep, MatrixTask } from '@badda/core';
import { ONE, ZERO, add, isNum, isOne, isZero, minus, mul, num, over, pow, sym, value, type Expr } from '../algebra/expr';
import { factorPoly, fromPoly } from '../algebra/poly';
import { solve } from '../algebra/solve';

/** Numbers only, always as exact fractions. */
type M = Expr[][];
const grid = (cells: M, bar?: number): MatrixGrid => ({ cells, bar });
const sub = (n: number) => String(n).replace(/\d/g, (d) => String.fromCharCode(0x2080 + Number(d)));
const row = (i: number) => `R${sub(i + 1)}`;
const plain = (e: Expr) => (isNum(e) ? `${e.n < 0n ? '−' : ''}${e.n < 0n ? -e.n : e.n}${e.d === 1n ? '' : `/${e.d}`}` : '?');
const less = (e: Expr) => isNum(e) && e.n < 0n;
const times = (a: M, b: M): M => a.map((r) => b[0]!.map((_, j) => add(...r.map((x, k) => mul(x, b[k]![j]!)))));
const identity = (n: number): M => Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? ONE : ZERO)));
const flip = (a: M): M => a[0]!.map((_, j) => a.map((r) => r[j]!));

/** "½", "0.5", "-3/4" or "7" as a fraction. Null for anything else. */
export function readNumber(text: string): Expr | null {
  const found = /^([+-]?)(\d*)(?:\.(\d+))?(?:\/(\d+))?$/.exec(text.trim().replace(/[−–]/g, '-'));
  if (!found || (!found[2] && !found[3]) || (found[3] && found[4])) return null;
  const [, sign, whole = '', part = '', low = '1'] = found;
  if (BigInt(low) === 0n) return null;
  return num((sign === '-' ? -1n : 1n) * BigInt(whole + part || '0'), 10n ** BigInt(part.length) * BigInt(low));
}

interface Reduced { cells: M; pivots: number[]; steps: MatrixStep[]; swaps: number }
/** Row reduction. `full` clears above the pivots too and makes them 1. Only the first `width` columns are led by pivots. */
function reduce(start: M, width: number, full: boolean, bar?: number): Reduced {
  let a = start.map((r) => [...r]);
  const steps: MatrixStep[] = [], pivots: number[] = [];
  let swaps = 0;
  const show = (ops: string[]) => ops.length && steps.push({ rule: 'rows', ops, grid: grid(a.map((r) => [...r]), bar) });
  for (let column = 0, at = 0; column < width && at < a.length; column++) {
    // A 1 to lead with keeps the fractions away; otherwise the first number that is not 0.
    let best = -1;
    for (let i = at; i < a.length; i++) if (!isZero(a[i]![column]!) && (best < 0 || (isOne(a[i]![column]!) && !isOne(a[best]![column]!)))) best = i;
    if (best < 0) continue;
    if (best !== at) {
      [a[at], a[best]] = [a[best]!, a[at]!];
      swaps++;
      show([`${row(at)} ↔ ${row(best)}`]);
    }
    const lead = a[at]![column]!;
    if (full && !isOne(lead)) {
      a[at] = a[at]!.map((x) => over(x, lead));
      const by = over(ONE, lead);
      show([`${row(at)} → ${isNum(by) && by.n === -1n && by.d === 1n ? '−' : isNum(by) && by.d !== 1n ? `(${plain(by)})` : plain(by)}${row(at)}`]);
    }
    const ops: string[] = [];
    a = a.map((r, i) => {
      if (i === at || (!full && i < at) || isZero(r[column]!)) return r;
      const by = over(r[column]!, a[at]![column]!);
      const size = less(by) ? mul(num(-1), by) : by;
      ops.push(`${row(i)} → ${row(i)} ${less(by) ? '+' : '−'} ${isOne(size) ? '' : isNum(size) && size.d !== 1n ? `(${plain(size)})` : plain(size)}${row(at)}`);
      return r.map((x, j) => minus(x, mul(by, a[at]![j]!)));
    });
    show(ops);
    pivots.push(column);
    at++;
  }
  return { cells: a, pivots, steps, swaps };
}

const shown = (e: Expr): MathNode => e;
/** a·b, with nothing worked out yet, so people can see the sum. */
const raw = (...of: Expr[]): MathNode => ({ k: 'prod', of });
const eq = (left: MathNode, right: MathNode): MathNode => ({ k: 'eq', left, right });

function determinant(a: M): { value: Expr; steps: MatrixStep[] } {
  const n = a.length;
  if (n === 1) return { value: a[0]![0]!, steps: [] };
  const two = (p: Expr, q: Expr, r: Expr, s: Expr) => minus(mul(p, s), mul(q, r));
  if (n === 2) {
    const [[p, q], [r, s]] = a as [[Expr, Expr], [Expr, Expr]];
    return { value: two(p, q, r, s), steps: [{ rule: 'ad-bc', math: { k: 'sum', of: [raw(p, s), raw(num(-1), q, r)] } }] };
  }
  if (n === 3) {
    const minors = [0, 1, 2].map((j) => {
      const [c1, c2] = [0, 1, 2].filter((c) => c !== j) as [number, number];
      return { of: [[a[1]![c1]!, a[1]![c2]!], [a[2]![c1]!, a[2]![c2]!]] as M, value: two(a[1]![c1]!, a[1]![c2]!, a[2]![c1]!, a[2]![c2]!) };
    });
    const parts = minors.map((m, j) => mul(num(j === 1 ? -1 : 1), a[0]![j]!, m.value));
    return {
      value: add(...parts),
      steps: [
        ...minors.map((m, j): MatrixStep => ({ rule: 'minor', ops: [`a${sub(1)}${sub(j + 1)} = ${plain(a[0]![j]!)}`], grid: grid(m.of), math: eq(sym(`M${sub(1)}${sub(j + 1)}`), shown(m.value)) })),
        { rule: 'expand-row', math: { k: 'sum', of: minors.map((m, j) => raw(...(j === 1 ? [num(-1)] : []), a[0]![j]!, m.value)) } },
      ],
    };
  }
  const { cells, pivots, steps, swaps } = reduce(a, n, false);
  if (pivots.length < n) return { value: ZERO, steps: [...steps, { rule: 'zero-row' }] };
  const line = cells.map((r, i) => r[i]!);
  return { value: mul(num(swaps % 2 ? -1 : 1), ...line), steps: [...steps, { rule: 'diagonal', ops: swaps ? [String(swaps)] : undefined, math: raw(...(swaps % 2 ? [num(-1)] : []), ...line) }] };
}

/** Vectors that `a` sends to nothing, one for each free letter. */
function kernel(a: M): Expr[][] {
  const width = a[0]!.length, { cells, pivots } = reduce(a, width, true);
  return Array.from({ length: width }, (_, j) => j).filter((j) => !pivots.includes(j)).map((free) => {
    const v = Array.from({ length: width }, (_, j) => (j === free ? ONE : ZERO)) as Expr[];
    pivots.forEach((p, i) => (v[p] = mul(num(-1), cells[i]![free]!)));
    // Whole numbers read better than fractions.
    const low = v.reduce((m, x) => (isNum(x) ? m * x.d / gcd(m, x.d) : m), 1n);
    return v.map((x) => mul(num(low), x));
  });
}
const gcd = (a: bigint, b: bigint): bigint => (b ? gcd(b, a % b) : a < 0n ? -a : a);

/** The polynomial whose roots are the eigenvalues, lowest power first (Faddeev and Le Verrier). */
function characteristic(a: M): Expr[] {
  const n = a.length, c: Expr[] = Array.from({ length: n + 1 }, () => ZERO as Expr);
  c[n] = ONE;
  let m = identity(n).map((r) => r.map(() => ZERO as Expr));
  for (let k = 1; k <= n; k++) {
    m = times(a, m).map((r, i) => r.map((x, j) => (i === j ? add(x, c[n - k + 1]!) : x)));
    c[n - k] = mul(num(-1, k), add(...times(a, m).map((r, i) => r[i]!)));
  }
  return c;
}

export function work(task: MatrixTask): MatrixAnswer {
  const read = (cells: string[][] | undefined): M | null => {
    const out = cells?.map((r) => r.map((t) => readNumber(t.trim() || '0')));
    return out?.every((r) => r.every(Boolean)) ? out as M : null;
  };
  const a = read(task.a), b = read(task.b);
  if (!a?.length || !a[0]!.length) return { ok: false, reason: 'number' };
  const [rows, columns] = [a.length, a[0]!.length], square = rows === columns;
  const needsB = task.op === 'add' || task.op === 'subtract' || task.op === 'multiply' || task.op === 'solve';
  if (needsB && !b) return { ok: false, reason: 'number' };
  const done = (more: Omit<Extract<MatrixAnswer, { ok: true }>, 'ok'>): MatrixAnswer => ({ ok: true, ...more });

  switch (task.op) {
    case 'add': case 'subtract': {
      if (b!.length !== rows || b![0]!.length !== columns) return { ok: false, reason: 'same-size' };
      const cells = a.map((r, i) => r.map((x, j) => (task.op === 'add' ? add : minus)(x, b![i]![j]!)));
      return done({ grid: grid(cells), steps: [] });
    }
    case 'multiply': {
      if (columns !== b!.length) return { ok: false, reason: 'inner-size' };
      const cells = times(a, b!);
      const steps = cells.flatMap((r, i) => r.map((x, j): MatrixStep => ({ rule: 'row-column', ops: [`c${sub(i + 1)}${sub(j + 1)}`], math: eq({ k: 'sum', of: a[i]!.map((p, k) => raw(p, b![k]![j]!)) }, shown(x)) })));
      return done({ grid: grid(cells), steps: steps.slice(0, 9) });
    }
    case 'transpose': return done({ grid: grid(flip(a)), steps: [] });
    case 'determinant': {
      if (!square) return { ok: false, reason: 'square' };
      const found = determinant(a);
      return done({ number: found.value, steps: found.steps });
    }
    case 'rank': {
      const { cells, pivots, steps } = reduce(a, columns, false);
      return done({ number: num(pivots.length), grid: grid(cells), steps });
    }
    case 'inverse': {
      if (!square) return { ok: false, reason: 'square' };
      const wide = a.map((r, i) => [...r, ...identity(rows)[i]!]);
      const { cells, pivots, steps } = reduce(wide, columns, true, columns);
      if (pivots.length < rows) return done({ note: 'no-inverse', steps });
      return done({ grid: grid(cells.map((r) => r.slice(columns))), steps: [{ rule: 'beside', grid: grid(wide, columns) }, ...steps] });
    }
    case 'solve': {
      if (b!.length !== rows || b![0]!.length !== 1) return { ok: false, reason: 'one-column' };
      const wide = a.map((r, i) => [...r, b![i]![0]!]);
      const { cells, pivots, steps } = reduce(wide, columns, true, columns);
      const all: MatrixStep[] = [{ rule: 'beside-b', grid: grid(wide, columns) }, ...steps];
      if (cells.some((r) => r.slice(0, columns).every(isZero) && !isZero(r[columns]!))) return done({ note: 'no-solution', steps: all });
      const free = Array.from({ length: columns }, (_, j) => j).filter((j) => !pivots.includes(j));
      const letters = ['t', 's', 'u', 'v', 'w'], name = (j: number) => sym(`x${sub(j + 1)}`);
      const values = Array.from({ length: columns }, (_, j) => {
        const at = pivots.indexOf(j);
        if (at < 0) return eq(name(j), sym(letters[free.indexOf(j)]!));
        return eq(name(j), add(cells[at]![columns]!, ...free.map((f, k) => mul(num(-1), cells[at]![f]!, sym(letters[k]!)))));
      });
      return done({ values, note: free.length ? 'endless' : undefined, steps: all });
    }
    case 'eigen': {
      if (!square) return { ok: false, reason: 'square' };
      if (rows > 3) return { ok: false, reason: 'too-big' };
      const p = characteristic(a), l = 'λ';
      const poly = add(...p.map((c, i) => mul(c, pow(sym(l), num(i)))).reverse());
      const steps: MatrixStep[] = [{ rule: 'characteristic', math: eq(poly, ZERO) }];
      const roots = rootsOf(p, l);
      if (!roots) return { ok: false, reason: 'too-hard' };
      const pairs = roots.map((root) => {
        const real = isNum(root) && root.d < 1_000_000n;
        const vectors = real ? kernel(a.map((r, i) => r.map((x, j) => (i === j ? minus(x, root) : x)))) : [];
        return { value: root, about: isNum(root) ? undefined : approx(root), vectors };
      });
      return done({ eigen: pairs, note: pairs.some((q) => !q.vectors.length) ? 'no-vectors' : undefined, steps });
    }
  }
}
/** A decimal that came from measuring. */
const decimal = (n: number) => num(BigInt(Math.round(n * 1e9)), 10n ** 9n + 7n);
/** Every different root, the complex ones too. Factor by factor, because one real root would hide a complex pair. */
function rootsOf(p: Expr[], l: string): Expr[] | null {
  const roots: Expr[] = [];
  for (const { poly } of factorPoly(p).parts) {
    const found = solve(fromPoly(poly, l), ZERO, l)?.answer.map((e) => (e.k === 'eq' ? e.right : e));
    if (!found) return null;
    roots.push(...found);
    // A cubic that does not factor, with one real root: divide it out and solve what is left by number.
    if (poly.length === 4 && found.length === 1) {
      const [c, b, a] = poly.map((x) => value(x) / value(poly[3]!)) as [number, number, number, number], r = value(found[0]!);
      const half = -(a + r) / 2, rest = b + r * (a + r);
      const deep = Math.sqrt(Math.max(0, rest - half * half));
      if (!Number.isFinite(c) || deep === 0) continue;
      for (const s of [-1, 1]) roots.push(add(decimal(half), mul(decimal(s * deep), sym('i'))));
    }
  }
  return roots;
}
function approx(e: Expr): number | undefined {
  const n = value(e);
  return Number.isFinite(n) ? Number(n.toPrecision(7)) : undefined;
}

export const exactMatrix: EngineAdapter<'matrix'> = {
  slot: 'matrix',
  info: { id: 'exact', version: '1', name: 'Badda matrices', licence: 'Apache-2.0', downloadBytes: 0 },
  supports: () => true,
  load: async () => ({ run: async (task) => work(task) }),
};
