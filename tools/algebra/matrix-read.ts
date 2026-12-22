import { plainDigits, type MatrixOp } from '@badda/core';

const OPS: [MatrixOp, RegExp][] = [
  ['determinant', /\b(determinant|det)\b|डिटरमिनान्ट|डिटर्मिनान्ट/], ['inverse', /\binverse\b|इन्भर्स/], ['eigen', /\beigen ?-?(values?|vectors?)?\b|आइगन/],
  ['transpose', /\btranspose\b|ट्रान्सपोज/], ['rank', /\brank\b|र्‍याङ्क/], ['multiply', /\b(multipl(y|ication)|guna|product)\b|गुणन/],
];
/** "1 2; 3 4", "[1 2 | 3 4]" or "[[1,2],[3,4]]" as rows of text. Null when the rows are uneven or something is not a number. */
export function readGrid(text: string): string[][] | null {
  const inner = plainDigits(text).replace(/[−–]/g, '-').trim().replace(/^\[?\s*[[(]|[\])]\s*\]?$/g, '');
  const rows = inner.split(/\s*(?:;|\||\n|\]\s*,?\s*\[|\)\s*,?\s*\()\s*/).map((r) => r.trim().split(/\s*,\s*|\s+/).filter(Boolean)).filter((r) => r.length);
  const even = rows.length > 0 && rows.length <= 5 && rows.every((r) => r.length === rows[0]!.length && r.length <= 5);
  return even && rows.every((r) => r.every((c) => /^[+-]?(\d+(\.\d+)?|\.\d+|\d+\/\d+)$/.test(c))) ? rows : null;
}

/** "determinant of [1 2; 3 4]", "matrix ko inverse nikala". Null when it is not about matrices. */
export function readMatrix(raw: string): { matrix: MatrixOp; grid?: string } | null {
  const text = raw.normalize('NFC').toLowerCase();
  const op = OPS.find(([, words]) => words.test(text))?.[0];
  const about = /\bmatri(x|ces|ks)\b|म्याट्रिक्स|म्याटृक्स/.test(text);
  // "rank", "inverse" and "multiply" have other meanings; the first and "eigen" do not.
  if (!about && op !== 'determinant' && op !== 'eigen') return null;
  const numbers = /[[(]?[[(]?\s*[-−]?[\d०-९.][\d०-९.,;|\s/[\]()−-]*/.exec(text)?.[0];
  const grid = numbers && readGrid(numbers);
  return { matrix: op ?? 'determinant', ...(grid && (grid.length > 1 || grid[0]!.length > 1) ? { grid: JSON.stringify(grid) } : {}) };
}
