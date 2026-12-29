export interface TableText { name: string; /** One line for each row, with tabs or commas between the cells. */ text: string }
export type TableProblem = 'locked' | 'unread';
export const isExcel = (name: string) => /\.xls[xm]?$/i.test(name);

/** The tables in a CSV, text or Excel file, as text. The Excel reader is fetched only for an Excel file. */
export async function openTable(file: File): Promise<TableText[] | TableProblem> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  if ((bytes[0] === 0x50 && bytes[1] === 0x4b) || (bytes[0] === 0xd0 && bytes[1] === 0xcf)) {
    const { readXlsx, LockedSheet } = await import('./xlsx');
    try {
      const cell = (text: string) => { const line = text.replace(/\s+/g, ' ').trim(); return line.startsWith('"') ? `"${line.replace(/"/g, '""')}"` : line; };
      const sheets = (await readXlsx(bytes)).map(({ name, rows }) => {
        const wide = rows.reduce((most, r) => Math.max(most, r.length), 0);
        return { name, text: rows.map((r) => Array.from({ length: wide }, (_, i) => cell(r[i] ?? '')).join('\t')).join('\n') };
      });
      return sheets.length ? sheets : 'unread';
    } catch (error) {
      if (error instanceof LockedSheet) return 'locked';
      console.warn('This file could not be read.', error);
      return 'unread';
    }
  }
  let text = new TextDecoder(bytes[0] === 0xff && bytes[1] === 0xfe ? 'utf-16le' : 'utf-8').decode(bytes);
  if (text.includes('\uFFFD')) text = new TextDecoder('windows-1252').decode(bytes);
  return [{ name: file.name, text }];
}
