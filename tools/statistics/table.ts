import { plainDigits } from '@badda/core';

export interface Column {
  name: string;
  cells: string[];
  /** Null where the cell is empty or not a number. */
  numbers: (number | null)[];
  numeric: boolean;
  /** Filled cells that are not numbers, in a column of numbers. */
  odd: number;
  /** Different answers, most common first. */
  answers: string[];
}
export interface Table { columns: Column[]; rows: number; header: boolean }

const EMPTY = /^(|-|–|—|\.|na|n\/a|nan|null|none|#n\/a)$/i;
/** "1,20,000", "१२.५" and "45%" are numbers. Empty and "n/a" are null, and words are undefined. */
export function toNumber(cell: string): number | null | undefined {
  const text = plainDigits(cell.trim()).replace(/[−–]/g, '-');
  if (EMPTY.test(text)) return null;
  const plain = text.replace(/%$/, '').replace(/(\d),(?=\d{2,3}(\D|$))/g, '$1').trim();
  return /^[+-]?(\d+(\.\d*)?|\.\d+)(e[+-]?\d+)?$/i.test(plain) ? Number(plain) : undefined;
}

/** Splits one kind of separated text, minding "quoted, commas" and line breaks inside quotes. */
function split(text: string, mark: string): string[][] {
  const rows: string[][] = [[]];
  let cell = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!;
    if (quoted) {
      if (c !== '"') cell += c;
      else if (text[i + 1] === '"') { cell += '"'; i++; } else quoted = false;
    } else if (c === '"' && !cell.trim()) { quoted = true; cell = ''; } else if (c === mark || c === '\n') {
      rows.at(-1)!.push(cell.trim());
      cell = '';
      if (c === '\n') rows.push([]);
    } else cell += c;
  }
  rows.at(-1)!.push(cell.trim());
  return rows.filter((r) => r.some((v) => v !== ''));
}

/** Reads cells copied from a spreadsheet, a CSV file, or just a list of numbers. */
export function readTable(raw: string, named?: boolean): Table | null {
  const text = raw.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').trim();
  if (!text) return null;
  // Numbers and nothing else, on one line or many: one column.
  const words = text.split(/[\s,;]+/).filter(Boolean);
  const lines = text.split('\n'), oneLine = lines.length === 1;
  let rows: string[][];
  if (oneLine && words.length > 1 && words.every((w) => typeof toNumber(w) === 'number')) rows = words.map((w) => [w]);
  else {
    const first = lines.slice(0, 20), count = (mark: string) => Math.min(...first.filter((l) => l.trim()).map((l) => l.split(mark).length - 1));
    const mark = ['\t', ';', ',', '|'].map((m) => [m, count(m)] as const).sort((a, b) => b[1] - a[1])[0]!;
    // Several numbers on a line with only spaces between.
    rows = mark[1] > 0 ? split(text, mark[0]) : first.every((l) => l.trim().split(/\s+/).length > 1 && l.trim().split(/\s+/).every((w) => toNumber(w) !== undefined)) ? lines.map((l) => l.trim().split(/\s+/)) : split(text, '\t');
  }
  const width = Math.max(...rows.map((r) => r.length));
  const header = named ?? (rows.length > 1 && rows[0]!.every((c) => typeof toNumber(c) !== 'number') && rows[0]!.some(Boolean));
  const body = header ? rows.slice(1) : rows, used = new Map<string, number>();
  const columns = Array.from({ length: width }, (_, j): Column => {
    const cells = body.map((r) => r[j] ?? ''), values = cells.map(toNumber);
    const good = values.filter((v) => typeof v === 'number').length, odd = values.filter((v) => v === undefined).length;
    const numeric = good > 0 && good >= 9 * odd;
    const counts = new Map<string, number>();
    cells.filter((c) => !EMPTY.test(c)).forEach((c) => counts.set(c, (counts.get(c) ?? 0) + 1));
    const base = (header && rows[0]![j]) || `Column ${j + 1}`, seen = used.get(base) ?? 0;
    used.set(base, seen + 1);
    return { name: seen ? `${base} (${seen + 1})` : base, cells: cells.map((c) => (EMPTY.test(c) ? '' : c)), numbers: values.map((v) => v ?? null), numeric, odd: numeric ? odd : 0, answers: [...counts].sort((a, b) => b[1] - a[1]).map(([c]) => c) };
  }).filter((c) => c.answers.length);
  return columns.length ? { columns, rows: body.length, header } : null;
}

/** Only the rows where every one of these columns has a number. */
export function together(columns: Column[]): number[][] {
  const keep = columns[0]!.numbers.map((_, r) => columns.every((c) => c.numbers[r] !== null));
  return columns.map((c) => c.numbers.filter((_, r) => keep[r]) as number[]);
}
export const only = (c: Column) => c.numbers.filter((v): v is number => v !== null);
/** Answers in a sensible order: 1, 2, 10 by size, words by the alphabet. */
export const inOrder = (answers: string[]) => [...answers].sort((a, b) => { const [x, y] = [toNumber(a), toNumber(b)]; return typeof x === 'number' && typeof y === 'number' ? x - y : a.localeCompare(b); });
