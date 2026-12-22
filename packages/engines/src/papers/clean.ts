import type { Paper } from '@badda/core';

const NAMED: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“' };
const decode = (text: string) => text.replace(/&(#x?[\da-f]+|[a-z]+);/gi, (all, code: string) => {
  if (code[0] !== '#') return NAMED[code.toLowerCase()] ?? all;
  const n = /^#x/i.test(code) ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
  return n > 0 && n < 0x110000 ? String.fromCodePoint(n) : '';
});
/** Titles and abstracts arrive with tags, entities (sometimes twice over) and stray line breaks. */
export function plain(text: string | null | undefined): string {
  if (!text) return '';
  const tidy = decode(decode(text)).replace(/<\/?[a-z][^<>]*>/gi, (tag) => (/^<\/?(i|b|em|strong|sub|sup|scp|jats:(italic|bold|sub|sup|sc))\b/i.test(tag) ? '' : ' '));
  return tidy.replace(/\s+/g, ' ').trim();
}
/** Only web addresses may become links. */
export const link = (url: string | null | undefined): string | undefined => (url && /^https?:\/\/[^\s"<>]+$/i.test(url) ? url : undefined);
export const doiOf = (raw: string | null | undefined): string | undefined => /10\.\d{4,9}\/\S+/.exec(raw ?? '')?.[0].toLowerCase();

const letters = (text: string) => text.normalize('NFKD').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');

/** One paper from two records, keeping the fuller side of each part. */
function join(a: Paper, b: Paper): Paper {
  const split = (p: Paper) => p.authors.length > 0 && p.authors.every((w) => w.family);
  const authors = !b.authors.length ? a.authors : !a.authors.length ? b.authors : split(b) && !split(a) && b.authors.length >= a.authors.length ? b.authors : a.authors;
  const free = a.free && b.free ? (b.free.pdf && !a.free.pdf ? b.free : a.free) : a.free ?? b.free;
  return {
    ...b, ...Object.fromEntries(Object.entries(a).filter(([, v]) => v !== undefined && v !== '')),
    id: a.doi ? a.id : b.doi ? b.id : a.id, authors, free, cited: Math.max(a.cited, b.cited),
    abstract: (a.abstract?.length ?? 0) >= (b.abstract?.length ?? 0) ? a.abstract : b.abstract,
    byNepal: a.byNepal || b.byNepal, nepjol: a.nepjol || b.nepjol, warning: a.warning ?? b.warning,
    kind: a.kind === 'other' || (a.kind === 'preprint' && b.kind !== 'other') ? b.kind : a.kind,
  } as Paper;
}

/** The same DOI, or the same long title within a year of each other, is the same paper. */
export function merge(lists: Paper[][]): Paper[] {
  const kept: { paper: Paper; score: number }[] = [], byDoi = new Map<string, number>(), byTitle = new Map<string, number[]>();
  for (const list of lists) {
    list.forEach((paper, place) => {
      const title = letters(paper.title), score = 1 / (12 + place);
      let at = paper.doi === undefined ? undefined : byDoi.get(paper.doi);
      // "Editorial" and "Introduction" are many different papers.
      if (at === undefined && title.length >= 24) at = byTitle.get(title)?.find((i) => { const y = kept[i]!.paper.year; return y === undefined || paper.year === undefined || Math.abs(y - paper.year) <= 1; });
      if (at === undefined) {
        at = kept.push({ paper, score }) - 1;
        byTitle.set(title, [...(byTitle.get(title) ?? []), at]);
      } else kept[at] = { paper: join(kept[at]!.paper, paper), score: kept[at]!.score + score };
      if (paper.doi) byDoi.set(paper.doi, at);
    });
  }
  // Found high up in several lists wins; free ones go first; ties keep their order.
  return kept.sort((a, b) => Number(!!b.paper.free) - Number(!!a.paper.free) || b.score - a.score).map((k) => k.paper);
}
