import type { Paper, PaperQuery } from '@badda/core';
import { doiOf, link, plain } from './clean';

interface Place { landing_page_url?: string | null; pdf_url?: string | null; source?: { display_name?: string | null; is_suspected_hijacked?: boolean } | null }
export interface Work {
  id: string; doi?: string | null; display_name?: string | null; publication_year?: number | null; type?: string | null; is_retracted?: boolean; cited_by_count?: number;
  authorships?: { raw_author_name?: string | null; author?: { display_name?: string | null }; countries?: string[] }[];
  primary_location?: Place | null; best_oa_location?: Place | null; open_access?: { is_oa?: boolean; oa_url?: string | null };
  biblio?: { volume?: string | null; issue?: string | null; first_page?: string | null; last_page?: string | null };
  abstract_inverted_index?: Record<string, number[]> | null;
}
const FIELDS = 'id,doi,display_name,publication_year,type,is_retracted,cited_by_count,authorships,primary_location,best_oa_location,open_access,biblio,abstract_inverted_index';
const NEPAL = '(Nepal OR Nepali OR Nepalese OR Kathmandu)';
export const PER_PAGE = 25;

/** Words and "quoted phrases" only: signs and AND, OR, NOT would change what the search means. */
export function words(text: string): string {
  const parts = text.normalize('NFC').match(/"[^"]+"|[^\s"]+/g) ?? [];
  return parts.map((p) => { const bare = p.replace(/[^\p{L}\p{M}\p{N}\s'’-]/gu, ' ').replace(/\s+/g, ' ').trim(); return p[0] === '"' && bare.includes(' ') ? `"${bare}"` : bare; })
    .map((w) => (/^(and|or|not)$/i.test(w) ? w.toLowerCase() : w)).filter((w) => /[\p{L}\p{N}]/u.test(w)).join(' ');
}

export function openAlexUrl(q: PaperQuery, about: boolean): string {
  const topic = words(q.topic), author = q.author ? words(q.author).replace(/"/g, '') : '';
  const search = [topic && (about ? `(${topic})` : topic), about && NEPAL].filter(Boolean).join(' AND ');
  const filter = [!about && 'authorships.countries:NP', author && `raw_author_name.search:${author}`, q.since && `publication_year:>${q.since - 1}`].filter(Boolean).join(',');
  const url = new URL('https://api.openalex.org/works');
  if (search) url.searchParams.set('search.title_and_abstract', search);
  if (filter) url.searchParams.set('filter', filter);
  url.searchParams.set('per-page', String(PER_PAGE));
  url.searchParams.set('page', String(q.page ?? 1));
  url.searchParams.set('select', FIELDS);
  return url.href;
}

const KINDS: Record<string, Paper['kind']> = { article: 'article', review: 'article', letter: 'article', editorial: 'article', 'book-chapter': 'chapter', book: 'book', dissertation: 'thesis', preprint: 'preprint', report: 'report', 'conference-paper': 'conference' };

/** Abstracts come as a list of words with their places. */
export function unfold(index: Record<string, number[]> | null | undefined): string {
  const out: string[] = [];
  for (const [word, places] of Object.entries(index ?? {})) for (const at of places) if (at < 5000) out[at] = word;
  return plain(out.filter((w) => w !== undefined).join(' '));
}

export function fromOpenAlex(w: Work): Paper | null {
  const title = plain(w.display_name);
  if (!title) return null;
  const doi = doiOf(w.doi), at = w.primary_location, open = w.best_oa_location;
  const pdf = link(open?.pdf_url), free = w.open_access?.is_oa ? pdf ?? link(w.open_access.oa_url) ?? link(open?.landing_page_url) : undefined;
  const { first_page: from, last_page: to } = w.biblio ?? {};
  return {
    id: doi ?? w.id, title, doi,
    authors: (w.authorships ?? []).map((a) => ({ name: plain(a.raw_author_name || a.author?.display_name) })).filter((a) => a.name),
    year: w.publication_year ?? undefined, kind: KINDS[w.type ?? ''] ?? 'other',
    where: plain(at?.source?.display_name) || undefined, volume: w.biblio?.volume ?? undefined, issue: w.biblio?.issue ?? undefined,
    pages: from ? (to && to !== from ? `${from}-${to}` : from) : undefined,
    url: doi ? `https://doi.org/${doi}` : link(at?.landing_page_url) ?? link(w.id),
    // A "PDF" address that is only the DOI opens the journal's page.
    free: free ? { url: free, pdf: free === pdf && !/\/\/(dx\.)?doi\.org\//.test(free) } : undefined,
    cited: w.cited_by_count ?? 0, abstract: unfold(w.abstract_inverted_index) || undefined,
    byNepal: (w.authorships ?? []).some((a) => a.countries?.includes('NP')), nepjol: !!doi?.startsWith('10.3126/'),
    warning: w.is_retracted ? 'retracted' : at?.source?.is_suspected_hijacked ? 'hijacked' : undefined,
  };
}
