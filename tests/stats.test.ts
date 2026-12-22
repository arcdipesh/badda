import { describe, expect, it } from 'vitest';
import type { StatsAnswer, StatsTask } from '@badda/core';
import { analyse } from '../packages/engines/src/stats/engine';
import bank from './stats-bank.json';
import more from './stats-more-bank.json';

interface Case { task: StatsTask; values: Record<string, number>; rows: Record<string, number>[]; checks: [string, number | null, number][] }
const cases = [...bank, ...more] as unknown as Case[];
/** Six digits agree, or both are as good as nothing. */
const close = (a: number | undefined, b: number, digits = 1e-6) => a !== undefined && (a === b || Math.abs(a - b) <= digits * Math.max(Math.abs(a), Math.abs(b)) || Math.max(Math.abs(a), Math.abs(b)) < 1e-13);

describe('statistics against SciPy, statsmodels and pandas', () => {
  for (const op of [...new Set(cases.map((c) => c.task.op))]) {
    it(op, () => {
      const wrong: string[] = [];
      for (const { task, values, rows, checks } of cases.filter((c) => c.task.op === op)) {
        const r = analyse(task), name = JSON.stringify(task).slice(0, 110);
        if (!r.ok) { wrong.push(`${name}: ${r.reason}`); continue; }
        for (const [k, v] of Object.entries(values)) if (!close(r.values[k], v)) wrong.push(`${name}: ${k} ${r.values[k]} not ${v}`);
        rows.forEach((row, i) => { for (const [k, v] of Object.entries(row)) if (!close(r.rows?.[i]?.[k], v)) wrong.push(`${name}: row ${i} ${k} ${r.rows?.[i]?.[k]} not ${v}`); });
        // Shapiro-Wilk is itself an approximation, so three digits will do.
        for (const [about, of, p] of checks) { const c = r.checks?.find((q) => q.about === about && (q.of ?? null) === of); if (!close(c?.p, p, 2e-3) && Math.max(c?.p ?? 1, p) > 1e-6) wrong.push(`${name}: ${about} ${c?.p} not ${p}`); }
      }
      expect(wrong).toEqual([]);
    });
  }
});

describe('statistics with awkward data', () => {
  const reason = (r: StatsAnswer) => (r.ok ? 'ok' : r.reason);
  it.each([
    [{ op: 'describe', x: [] }, 'too-few'], [{ op: 'describe', x: [5] }, 'ok'], [{ op: 'describe', x: [2, 2, 2] }, 'ok'], [{ op: 'describe', x: [1, NaN] }, 'bad-input'],
    [{ op: 't-two', x: [1], y: [1, 2] }, 'too-few'], [{ op: 't-two', x: [3, 3], y: [3, 3] }, 'no-spread'], [{ op: 't-one', x: [0.1, 0.1, 0.1], mean: 0 }, 'no-spread'], [{ op: 't-paired', x: [1, 2, 3], y: [2, 3, 4] }, 'no-spread'], [{ op: 't-paired', x: [1, 2, 3], y: [2, 3] }, 'bad-input'],
    [{ op: 'anova', groups: [[1, 2]] }, 'too-few'], [{ op: 'anova', groups: [[1, 1], [2, 2]] }, 'no-spread'], [{ op: 'chi-table', table: [[1, 0], [2, 0]] }, 'too-few'], [{ op: 'chi-table', table: [[1, -1], [2, 0]] }, 'bad-input'],
    [{ op: 'correlate', x: [1, 2, 3], y: [4, 4, 4] }, 'no-spread'], [{ op: 'regress', y: [1, 2, 4, 9, 3], x: [[1, 2, 3, 4, 5], [2, 4, 6, 8, 10]] }, 'columns-repeat'], [{ op: 'regress', y: [1, 2], x: [[1, 2]] }, 'too-few'],
    [{ op: 'importance', items: [[1, 6]], top: 5 }, 'bad-input'], [{ op: 'below', dist: 'normal', params: [0, 0], at: 1 }, 'bad-input'], [{ op: 'below', dist: 'binomial', params: [2.5, 0.5], at: 1 }, 'bad-input'], [{ op: 'value', dist: 't', params: [5], p: 1 }, 'bad-input'],
    [{ op: 'sample-size', margin: 0, share: 0.5 }, 'bad-input'],
  ] as [StatsTask, string][])('%j: %s', (task, want) => expect(reason(analyse(task))).toBe(want));
  it('a perfect line has no error left', () => {
    const r = analyse({ op: 'regress', y: [3, 5, 7, 9], x: [[1, 2, 3, 4]] });
    expect(r.ok && [r.rows![0]!.b, r.rows![1]!.b, r.values.r2].map((v) => +v!.toFixed(9))).toEqual([1, 2, 1]);
  });
  it('finds the usual sample sizes', () => {
    const size = (population?: number) => { const r = analyse({ op: 'sample-size', margin: 0.05, share: 0.5, population }); return r.ok ? r.values : {}; };
    // Cochran's 385. Always rounded up, so 500 gives 218 where Krejcie and Morgan's table prints 217.
    expect(size().needed).toBe(385);
    expect([100, 500, 1000, 10000].map((n) => size(n).needed)).toEqual([80, 218, 278, 370]);
    expect([500, 1000].map((n) => size(n).yamane)).toEqual([223, 286]);
  });
});
