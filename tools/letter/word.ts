/**
 * The letter as a Word file (.docx), with real words that can be changed. A .docx is a zip of XML, small enough to write by hand, so there is no library to download.
 * Word shapes the Nepali letters itself, with a font that the computer has. That is why the PDF is a picture and this is not.
 */
import type { Lang } from '@badda/core';
import { numbered, type Letter } from './letters';

export const WORD_TYPE = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

/** In twentieths of a point, as Word counts. The same page as in the PDF: A4, with the same edges. */
const PAGE = { width: 11906, height: 16838, edge: 1368 }, MIDDLE = 4900;
/** Half points: 13 pt. */
const SIZE = 26;

const escape = (text: string) => text.replace(/[^\t\n\r\u0020-\ud7ff\ue000-\ufffd\u{10000}-\u{10ffff}]/gu, '').replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

interface Look { align?: 'right' | 'center'; bold?: boolean; first?: number; left?: number; hanging?: number; after?: number; /** Stays on one page with what follows. */ keep?: boolean }
// The order of the parts inside pPr is fixed. Word calls a file with another order broken.
const paragraph = (text: string, { align, bold, first, left, hanging, after = 0, keep }: Look = {}) => `<w:p><w:pPr>${keep ? '<w:keepNext/>' : ''}<w:keepLines/><w:spacing w:after="${after}"/>${
  first || left || hanging ? `<w:ind${left ? ` w:left="${left}"` : ''}${hanging ? ` w:hanging="${hanging}"` : first ? ` w:firstLine="${first}"` : ''}/>` : ''}${align ? `<w:jc w:val="${align}"/>` : ''}</w:pPr><w:r>${
  bold ? '<w:rPr><w:b/><w:bCs/></w:rPr>' : ''}<w:t xml:space="preserve">${escape(text)}</w:t></w:r></w:p>`;

function page(l: Letter, lang: Lang): string {
  const last = (all: string[], i: number) => i === all.length - 1;
  return [
    paragraph(l.date, { align: 'right', after: 320 }),
    ...l.to.map((t, i) => paragraph(t, { after: last(l.to, i) ? 320 : 0 })),
    paragraph(l.subject, { align: 'center', bold: true, after: 320, keep: true }),
    paragraph(l.greeting, { after: 100, keep: true }),
    ...l.body.map((t, i) => paragraph(t, { first: 640, after: last(l.body, i) ? 420 : 160 })),
    ...l.sign.map((t, i) => paragraph(t, { left: MIDDLE, bold: !i, after: last(l.sign, i) ? 320 : 40, keep: !last(l.sign, i) })),
    ...(l.attached.length ? [paragraph(lang === 'ne' ? 'संलग्न कागजात:' : 'Attached:', { bold: true, keep: true }), ...l.attached.map((t, i) => paragraph(`${numbered(i, lang)}. ${t}`, { left: 360, hanging: 360 }))] : []),
  ].join('');
}

const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n', W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"', OFFICE = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', PACKAGE = 'http://schemas.openxmlformats.org/package/2006';
function parts(l: Letter, lang: Lang): [name: string, text: string][] {
  return [
    ['[Content_Types].xml', `<Types xmlns="${PACKAGE}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="${WORD_TYPE}.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>`],
    ['_rels/.rels', `<Relationships xmlns="${PACKAGE}/relationships"><Relationship Id="rId1" Type="${OFFICE}/officeDocument" Target="word/document.xml"/></Relationships>`],
    ['word/_rels/document.xml.rels', `<Relationships xmlns="${PACKAGE}/relationships"><Relationship Id="rId1" Type="${OFFICE}/styles" Target="styles.xml"/></Relationships>`],
    // Nirmala UI comes with Windows. Elsewhere Word takes the Nepali font that is there. `cs` is what Word uses for Devanagari.
    ['word/styles.xml', `<w:styles ${W}><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Times New Roman" w:eastAsia="Times New Roman" w:hAnsi="Times New Roman" w:cs="Nirmala UI"/><w:sz w:val="${SIZE}"/><w:szCs w:val="${SIZE - 2}"/><w:lang w:val="en-GB" w:eastAsia="en-US" w:bidi="ne-NP"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="0" w:line="300" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style></w:styles>`],
    ['word/document.xml', `<w:document ${W}><w:body>${page(l, lang)}<w:sectPr><w:pgSz w:w="${PAGE.width}" w:h="${PAGE.height}"/><w:pgMar w:top="${PAGE.edge}" w:right="${PAGE.edge}" w:bottom="${PAGE.edge}" w:left="${PAGE.edge}" w:header="708" w:footer="708" w:gutter="0"/></w:sectPr></w:body></w:document>`],
  ];
}

function checksum(bytes: Uint8Array): number {
  let c = ~0;
  for (const b of bytes) { c ^= b; for (let i = 0; i < 8; i++) c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0); }
  return ~c >>> 0;
}
/** A zip without packing: a letter is a few kilobytes. */
function zip(files: [name: string, text: string][]): Uint8Array<ArrayBuffer> {
  const out: number[] = [], list: number[] = [], n = (value: number, size: number) => Array.from({ length: size }, (_, i) => (value >>> (8 * i)) & 255);
  for (const [name, text] of files) {
    const title = new TextEncoder().encode(name), bytes = new TextEncoder().encode(XML + text), at = out.length;
    // Version, flags, not packed, no time, 1 January 1980, checksum and both sizes. The same words stand in the list at the end.
    const about = [...n(20, 2), ...n(0, 2), ...n(0, 2), ...n(0, 2), ...n(0x21, 2), ...n(checksum(bytes), 4), ...n(bytes.length, 4), ...n(bytes.length, 4), ...n(title.length, 2), ...n(0, 2)];
    for (const b of [...n(0x04034b50, 4), ...about, ...title]) out.push(b);
    for (const b of bytes) out.push(b);
    for (const b of [...n(0x02014b50, 4), ...n(20, 2), ...about, ...n(0, 2), ...n(0, 2), ...n(0, 2), ...n(0, 4), ...n(at, 4), ...title]) list.push(b);
  }
  return new Uint8Array([...out, ...list, ...n(0x06054b50, 4), ...n(0, 4), ...n(files.length, 2), ...n(files.length, 2), ...n(list.length, 4), ...n(out.length, 4), ...n(0, 2)]);
}

export const toWord = (l: Letter, lang: Lang) => zip(parts(l, lang));
