import type { Paper, PaperAuthor } from '@badda/core';

/** Some journals write a name twice, as in "पन्थ Panth". A citation needs it once. */
function oneScript(text: string): string {
  const words = text.trim().split(/\s+/), latin = words.filter((w) => /\p{Script=Latin}/u.test(w));
  return latin.length && latin.length < words.length && words.some((w) => /\p{Script=Devanagari}/u.test(w)) ? latin.join(' ') : text.trim();
}
/** "Om Prakash Giri" → Giri and Om Prakash. Names in other scripts stay whole. */
export function nameParts({ name: raw, family, given }: PaperAuthor): { family: string; given: string } {
  if (family) return { family: oneScript(family), given: oneScript(given ?? '') };
  const name = oneScript(raw);
  if (name.includes(',')) { const [last = '', ...rest] = name.split(','); return { family: last.trim(), given: rest.join(' ').trim() }; }
  const words = name.trim().split(/\s+/);
  if (words.length < 2 || !/^[\p{Script=Latin}\p{M}.'’\s-]+$/u.test(name)) return { family: name.trim(), given: '' };
  // "Ludwig van der Berg" keeps its small words.
  let from = words.length - 1;
  while (from > 1 && /^(van|von|der|den|de|la|di|da|al|el|bin|ibn)$/.test(words[from - 1]!)) from--;
  return { family: words.slice(from).join(' '), given: words.slice(0, from).join(' ') };
}
const capital = (text: string) => (text === text.toUpperCase() && /[A-Z]{3}/.test(text) ? text.toLowerCase().replace(/(^|[\s'’-])\p{L}/gu, (c) => c.toUpperCase()) : text);
const initials = (given: string) => given.split(/[\s.]+/).filter(Boolean).map((w) => w.split('-').filter(Boolean).map((p) => `${p[0]!.toUpperCase()}.`).join('-')).join(' ');
const range = (pages: string) => pages.replace(/\s*[-–—]+\s*/, '–');
const stop = (text: string) => (/[.?!]$/.test(text) ? text : `${text}.`);

/** APA, 7th edition. Plain text, so italics have to be added by hand. */
export function apa(p: Paper): string {
  const names = p.authors.map(nameParts).map(({ family, given }) => [capital(family), initials(given)].filter(Boolean).join(', '));
  const who = names.length > 20 ? `${names.slice(0, 19).join(', ')}, . . . ${names.at(-1)}` : names.length > 1 ? `${names.slice(0, -1).join(', ')}, & ${names.at(-1)}` : names[0] ?? '';
  const year = `(${p.year ?? 'n.d.'}).`, title = stop(p.title), end = p.doi ? `https://doi.org/${p.doi}` : p.url ?? '';
  const book = p.kind === 'chapter' && p.where, place = p.where && (book ? `In ${p.where}${p.pages ? ` (pp. ${range(p.pages)})` : ''}` : [`${p.where}${p.volume ? `, ${p.volume}${p.issue ? `(${p.issue})` : ''}` : p.issue ? `, (${p.issue})` : ''}`, p.pages && range(p.pages)].filter(Boolean).join(', '));
  // Without a writer, the title moves to the front.
  return [...(who ? [stop(who), year, title] : [title, year]), place && stop(place), end].filter(Boolean).join(' ');
}

/** For Zotero, Mendeley and EndNote. */
export function ris(papers: Paper[]): string {
  const type = { article: 'JOUR', chapter: 'CHAP', book: 'BOOK', thesis: 'THES', conference: 'CPAPER', preprint: 'UNPB', report: 'RPRT', other: 'GEN' };
  return papers.map((p) => {
    const [from, to] = (p.pages ?? '').split(/\s*[-–—]+\s*/), lines: [string, string | number | undefined][] = [
      ['TY', type[p.kind]], ...p.authors.map((a): [string, string] => { const n = nameParts(a); return ['AU', [n.family, n.given].filter(Boolean).join(', ')]; }),
      ['TI', p.title], [p.kind === 'chapter' ? 'T2' : 'JO', p.where], ['PY', p.year], ['VL', p.volume], ['IS', p.issue], ['SP', from], ['EP', to], ['DO', p.doi], ['UR', p.url], ['L1', p.free?.pdf ? p.free.url : undefined], ['AB', p.abstract],
    ];
    return `${lines.filter(([, v]) => v !== undefined && v !== '').map(([k, v]) => `${k}  - ${String(v).replace(/\s+/g, ' ')}`).join('\r\n')}\r\nER  - \r\n`;
  }).join('\r\n');
}

/** For LaTeX. */
export function bibtex(papers: Paper[]): string {
  const used = new Map<string, number>(), safe = (text: string) => text.replace(/\\/g, '\\textbackslash{}').replace(/([&%$#_{}])/g, '\\$1');
  const type = { article: 'article', chapter: 'incollection', book: 'book', thesis: 'phdthesis', conference: 'inproceedings', preprint: 'unpublished', report: 'techreport', other: 'misc' };
  return papers.map((p) => {
    const ascii = (text: string) => text.normalize('NFKD').replace(/[^a-z0-9]/gi, '').toLowerCase();
    const base = `${ascii(p.authors[0] ? nameParts(p.authors[0]).family : '') || 'paper'}${p.year ?? ''}${ascii(p.title.split(/\s+/).find((w) => w.length > 3) ?? '')}`, seen = used.get(base) ?? 0;
    used.set(base, seen + 1);
    const fields: [string, string | undefined][] = [
      ['author', p.authors.map(nameParts).map((n) => (n.given ? `${safe(n.family)}, ${safe(n.given)}` : `{${safe(n.family)}}`)).join(' and ') || undefined], ['title', `{${safe(p.title)}}`],
      [p.kind === 'article' ? 'journal' : 'booktitle', p.where && safe(p.where)], ['year', p.year?.toString()], ['volume', p.volume && safe(p.volume)], ['number', p.issue && safe(p.issue)], ['pages', p.pages?.replace(/\s*[-–—]+\s*/, '--')], ['doi', p.doi], ['url', p.url],
    ];
    return `@${type[p.kind]}{${base}${seen ? String.fromCharCode(97 + seen) : ''},\n${fields.filter(([, v]) => v).map(([k, v]) => `  ${k} = {${v}}`).join(',\n')}\n}\n`;
  }).join('\n');
}
