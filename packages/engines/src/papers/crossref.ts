import type { Paper, PaperQuery } from '@badda/core';
import { doiOf, link, plain } from './clean';
import { PER_PAGE, words } from './openalex';

export interface Item {
  DOI: string; title?: string[]; type?: string; volume?: string; issue?: string; page?: string; abstract?: string; publisher?: string; 'container-title'?: string[]; 'is-referenced-by-count'?: number;
  author?: { given?: string; family?: string; name?: string; affiliation?: { name?: string }[] }[];
  published?: { 'date-parts'?: (number | null)[][] }; link?: { URL: string; 'content-type'?: string }[]; license?: { URL?: string }[]; 'update-to'?: unknown;
}
const FIELDS = 'DOI,title,author,container-title,published,type,volume,issue,page,abstract,link,license,is-referenced-by-count,publisher';

/** `everything` searches all of Crossref instead of only Nepal Journals Online. */
export function crossrefUrl(q: PaperQuery, everything = false): string {
  const url = new URL('https://api.crossref.org/works'), topic = words(q.topic).replace(/"/g, ''), author = q.author ? words(q.author).replace(/"/g, '') : '';
  const about = everything ? `${topic} Nepal`.trim() : topic;
  if (about) url.searchParams.set('query.bibliographic', about);
  if (author) url.searchParams.set('query.author', author);
  const filter = [!everything && 'prefix:10.3126', q.since && `from-pub-date:${q.since}`].filter(Boolean).join(',');
  if (filter) url.searchParams.set('filter', filter);
  url.searchParams.set('rows', String(PER_PAGE));
  if ((q.page ?? 1) > 1) url.searchParams.set('offset', String((q.page! - 1) * PER_PAGE));
  url.searchParams.set('select', FIELDS);
  return url.href;
}

const KINDS: Record<string, Paper['kind']> = { 'journal-article': 'article', 'book-chapter': 'chapter', book: 'book', monograph: 'book', 'edited-book': 'book', dissertation: 'thesis', 'proceedings-article': 'conference', 'posted-content': 'preprint', report: 'report' };
/** Some journals file a writer's job and college as if it were a second writer. */
const isPlace = (name: string) => /\b(department|university|college|institute|campus|school|scholar|professor|lecturer|ministry|faculty)\b|,.*,/i.test(name);

export function fromCrossref(i: Item): Paper | null {
  const title = plain(i.title?.[0]), doi = doiOf(i.DOI);
  if (!title || !doi) return null;
  const nepjol = doi.startsWith('10.3126/'), places = (i.author ?? []).flatMap((a) => [...(a.affiliation ?? []).map((p) => p.name ?? ''), a.name && isPlace(a.name) ? a.name : '']);
  const page = `https://doi.org/${doi}`, pdf = nepjol ? link(i.link?.find((l) => /pdf|unspecified/.test(l['content-type'] ?? '') || /\/download\//.test(l.URL))?.URL) : undefined;
  const open = nepjol || i.license?.some((l) => /creativecommons\.org/.test(l.URL ?? ''));
  return {
    id: doi, title, doi, url: page, nepjol, cited: i['is-referenced-by-count'] ?? 0,
    authors: (i.author ?? []).flatMap((a) => {
      const [given, family] = [plain(a.given), plain(a.family)];
      if (family) return [{ name: [given, family].filter(Boolean).join(' '), family, ...(given ? { given } : {}) }];
      const name = given || plain(a.name);
      return name && !isPlace(name) ? [{ name }] : [];
    }),
    year: i.published?.['date-parts']?.[0]?.[0] ?? undefined, kind: KINDS[i.type ?? ''] ?? 'other', where: plain(i['container-title']?.[0]) || undefined,
    volume: i.volume, issue: i.issue, pages: i.page, free: open ? { url: pdf ?? page, pdf: !!pdf } : undefined,
    abstract: plain(i.abstract) || undefined, byNepal: places.some((p) => /nepal/i.test(p)),
  };
}
/** Crossref answers "landslide Nepal" with every landslide there is, so look for Nepal ourselves. */
export const isNepal = (p: Paper) => p.nepjol || p.byNepal || /nepal|kathmandu|नेपाल/i.test(`${p.title} ${p.abstract ?? ''} ${p.where ?? ''}`);
