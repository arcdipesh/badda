/**
 * Reads the cells of an Excel file (.xlsx), and nothing else: no formulas, colours or charts.
 * The file is a zip of XML. The browser unzips it, so there is no library to download.
 */
export interface Sheet { name: string; rows: string[][] }
export class LockedSheet extends Error {}

/** Unzipped, all together. A small file can be made that unzips to something huge. */
const MOST_BYTES = 150_000_000, MOST_CELLS = 1_000_000;

async function unzip(file: Uint8Array): Promise<(name: string) => Promise<string | null>> {
  const view = new DataView(file.buffer, file.byteOffset, file.byteLength), names = new Map<string, { at: number; packed: number; how: number }>();
  let end = file.length - 22;
  while (end >= 0 && view.getUint32(end, true) !== 0x06054b50) end--;
  if (end < 0) throw new Error('not a zip file');
  let at = view.getUint32(end + 16, true), total = 0;
  for (let n = view.getUint16(end + 10, true); n > 0; n--) {
    if (view.getUint32(at, true) !== 0x02014b50) throw new Error('broken zip file');
    const long = view.getUint16(at + 28, true), name = new TextDecoder().decode(file.subarray(at + 46, at + 46 + long));
    names.set(name.replace(/^\//, ''), { how: view.getUint16(at + 10, true), packed: view.getUint32(at + 20, true), at: view.getUint32(at + 42, true) });
    at += 46 + long + view.getUint16(at + 30, true) + view.getUint16(at + 32, true);
  }
  return async (name) => {
    const entry = names.get(name);
    if (!entry) return null;
    const start = entry.at + 30 + view.getUint16(entry.at + 26, true) + view.getUint16(entry.at + 28, true), bytes = file.slice(start, start + entry.packed);
    if (entry.how === 0) return new TextDecoder().decode(bytes);
    if (entry.how !== 8) throw new Error(`zip method ${entry.how}`);
    // Written by hand and not with `pipeThrough`, which not every Safari does well.
    const { readable, writable } = new DecompressionStream('deflate-raw'), writer = writable.getWriter(), sent = writer.write(bytes).then(() => writer.close());
    // A broken file fails on the reading side. Here it would only be said twice.
    sent.catch(() => undefined);
    const reader = readable.getReader(), decoder = new TextDecoder(), parts: string[] = [];
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if ((total += value.length) > MOST_BYTES) { await reader.cancel(); throw new Error('too big'); }
      parts.push(decoder.decode(value, { stream: true }));
    }
    return parts.join('') + decoder.decode();
  };
}

const NAMED: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const plain = (xml: string) => xml
  .replace(/&(?:#x([0-9a-f]+)|#(\d+)|(\w+));/gi, (all, hex?: string, dec?: string, name?: string) => (hex ? String.fromCodePoint(parseInt(hex, 16)) : dec ? String.fromCodePoint(Number(dec)) : NAMED[name!] ?? all))
  .replace(/_x000D_/g, '');
const attribute = (tag: string, name: string) => { const found = new RegExp(`(?:^|\\s)${name}=(?:"([^"]*)"|'([^']*)')`).exec(tag); return found ? plain(found[1] ?? found[2]!) : undefined; };
/** The writing in a cell, without the small readings that Japanese puts above it. */
const writing = (xml: string) => [...xml.replace(/<(?:\w+:)?rPh\b[\s\S]*?<\/(?:\w+:)?rPh>/g, '').matchAll(/<(?:\w+:)?t(?:\s[^>]*)?>([\s\S]*?)<\/(?:\w+:)?t>/g)].map((m) => plain(m[1]!)).join('');

/** Excel keeps a date as a number of days. Only its format says that it is a date. */
function dateFormats(styles: string | null): boolean[] {
  if (!styles) return [];
  const own = new Map<string, string>();
  for (const [tag] of styles.matchAll(/<(?:\w+:)?numFmt\s[^>]*>/g)) own.set(attribute(tag, 'numFmtId')!, attribute(tag, 'formatCode') ?? '');
  const cells = /<(?:\w+:)?cellXfs[\s\S]*?<\/(?:\w+:)?cellXfs>/.exec(styles)?.[0] ?? '';
  return [...cells.matchAll(/<(?:\w+:)?xf\s[^>]*>/g)].map(([tag]) => {
    const id = attribute(tag, 'numFmtId') ?? '0', format = own.get(id);
    if (format === undefined) return (Number(id) >= 14 && Number(id) <= 22) || (Number(id) >= 45 && Number(id) <= 47);
    return /[ymdhs]/i.test(format.replace(/"[^"]*"|\\.|\[(?!h|m|s)[^\]]*\]/gi, '').replace(/general/gi, ''));
  });
}
function dateOf(days: number, from1904: boolean): string {
  // Excel believes that 1900 was a leap year.
  const at = new Date(Math.round((days + (from1904 ? 1462 : days < 60 ? 1 : 0) - 25569) * 86400) * 1000), text = Number.isNaN(at.getTime()) ? String(days) : at.toISOString();
  const day = text.slice(0, 10), time = text.slice(11, 16);
  return days < 1 ? time : time === '00:00' ? day : `${day} ${time}`;
}
const column = (ref: string) => { let n = 0; for (const c of ref) { const v = c.charCodeAt(0) - 64; if (v < 1 || v > 26) break; n = n * 26 + v; } return n - 1; };

/** Every sheet that has something in it, in the order of the tabs. */
export async function readXlsx(file: Uint8Array): Promise<Sheet[]> {
  // The old .xls format starts like this, and so does an .xlsx with a password.
  if (file[0] === 0xd0 && file[1] === 0xcf) throw new LockedSheet();
  const open = await unzip(file), book = await open('xl/workbook.xml');
  if (!book) throw new Error('no workbook');
  const links = new Map([...((await open('xl/_rels/workbook.xml.rels')) ?? '').matchAll(/<(?:\w+:)?Relationship\s[^>]*>/g)].map(([tag]) => [attribute(tag, 'Id'), attribute(tag, 'Target')!]));
  const shared = [...((await open('xl/sharedStrings.xml')) ?? '').matchAll(/<(?:\w+:)?si(?:\s[^>]*)?(?:\/>|>([\s\S]*?)<\/(?:\w+:)?si>)/g)].map((m) => writing(m[1] ?? ''));
  const dates = dateFormats(await open('xl/styles.xml')), from1904 = /date1904=["'](?:1|true)/.test(book), sheets: Sheet[] = [];
  let count = 0;
  for (const [tag] of book.matchAll(/<(?:\w+:)?sheet\s[^>]*>/g)) {
    const target = links.get(attribute(tag, 'r:id') ?? attribute(tag, '\\w+:id')) ?? '', xml = await open(target.startsWith('/') ? target.slice(1) : `xl/${target}`);
    if (!xml) continue;
    const rows: string[][] = [];
    for (const [, body] of xml.matchAll(/<(?:\w+:)?row(?:\s[^>]*?)?(?:\/>|>([\s\S]*?)<\/(?:\w+:)?row>)/g)) {
      const row: string[] = [];
      for (const [, about, inside] of (body ?? '').matchAll(/<(?:\w+:)?c(?=[\s>/])([^>]*?)(?:\/>|>([\s\S]*?)<\/(?:\w+:)?c>)/g)) {
        const ref = attribute(about!, 'r'), at = ref ? column(ref) : row.length, type = attribute(about!, 't');
        if (inside === undefined || at < 0 || at > 16_383) continue;
        const value = plain(/<(?:\w+:)?v(?:\s[^>]*)?>([\s\S]*?)<\/(?:\w+:)?v>/.exec(inside)?.[1] ?? '');
        const text = type === 's' ? shared[Number(value)] ?? '' : type === 'inlineStr' ? writing(inside) : type === 'b' ? (value === '1' ? 'TRUE' : 'FALSE') : type === 'e' ? ''
          : type || !value ? value : dates[Number(attribute(about!, 's') ?? 0)] ? dateOf(Number(value), from1904) : tidy(value);
        if (!text) continue;
        while (row.length < at) row.push('');
        row[at] = text;
        if (++count > MOST_CELLS) throw new Error('too big');
      }
      if (row.some((c) => c.trim())) rows.push(row);
    }
    if (rows.length) sheets.push({ name: attribute(tag, 'name') ?? '', rows: untitled(rows) });
  }
  return sheets;
}
/** 0.1 + 0.2 is kept as 0.30000000000000004. */
const tidy = (value: string) => (value.length > 15 && Number.isFinite(Number(value)) ? String(Number(Number(value).toPrecision(15))) : value);
/** Many sheets start with a title over the table. It is not a column. */
function untitled(rows: string[][]): string[][] {
  const filled = rows.map((r) => r.filter((c) => c.trim()).length), usual = [...filled].sort((a, b) => a - b)[filled.length >> 1]!;
  let from = 0;
  while (usual >= 3 && from < rows.length - 2 && filled[from]! < Math.min(3, usual / 2 + 0.5)) from++;
  return rows.slice(from);
}
