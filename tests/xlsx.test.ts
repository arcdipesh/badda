import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { fileKind, openTable, type TableText } from '@badda/core';
import { readTable } from '../tools/statistics/table';

const open = (bytes: Uint8Array | string, name = 'a.xlsx') => openTable(new File([bytes as BlobPart], name));
const survey = readFileSync('e2e/fixtures/survey.xlsx');

describe('Excel files', () => {
  it('reads every sheet with something in it: dates, formulas, Nepali, and a title over the table', async () => {
    const [first, second, ...more] = (await open(survey)) as TableText[];
    expect([first!.name, second!.name, more.length]).toEqual(['सर्वे', 'Before & after', 0]);
    expect(first!.text.split('\n').map((l) => l.split('\t'))).toEqual([
      ['Name', 'Role', 'Visited', 'Score', 'Double'],
      ['राम "K" श्रेष्ठ', 'Engineer', '2026-12-01', '4', '8'],
      ['Sita Thapa', 'Contractor', '2026-12-02', '5', '10'],
      ['Hari & Co', 'Engineer', '', '3', '6'],
      ['Gita', 'Client', '2024-02-29', '0.3', '0.6'],
      ['Rita', 'Client', '', '', 'TRUE'],
    ]);
    const table = readTable(first!.text)!;
    expect(table.columns.map((c) => [c.name, c.numeric])).toEqual([['Name', false], ['Role', false], ['Visited', false], ['Score', true], ['Double', true]].map(([a, b]) => (a === 'Double' ? [a, false] : [a, b])));
  });
  it('says so when it cannot', async () => {
    expect(await open(new Uint8Array([0xd0, 0xcf, 0x11, 0xe0]))).toBe('locked');
    expect(await open('PK\u0003\u0004 not a zip')).toBe('unread');
    expect(await open(survey.subarray(0, 3000))).toBe('unread');
  });
  it('is a table, like a CSV', async () => {
    expect(['a.xlsx', 'b.XLS', 'c.csv', 'd.docx'].map((name) => fileKind({ name, type: '' }))).toEqual(['table', 'table', 'table', 'office']);
    expect(await open('a,b\n1,2', 'a.csv')).toEqual([{ name: 'a.csv', text: 'a,b\n1,2' }]);
  });
});
