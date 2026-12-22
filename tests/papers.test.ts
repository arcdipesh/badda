import { writeFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Paper, PaperQuery } from '@badda/core';
import { merge, plain } from '../packages/engines/src/papers/clean';
import { crossrefUrl, fromCrossref } from '../packages/engines/src/papers/crossref';
import { findPapers } from '../packages/engines/src/papers/engine';
import { fromOpenAlex, openAlexUrl, unfold, words } from '../packages/engines/src/papers/openalex';
import { apa, bibtex, nameParts, ris } from '../tools/papers/cite';
import { readAsked } from '../tools/papers/read';
import example from '../tools/papers/example.json';
// What the two catalogues really answered to "construction delay" on 22 December 2026, with unused fields left out.
import recorded from './papers/recorded.json';

type Answer = 'ok' | number | 'down';
let asked: string[] = [];
/** Stands in for the internet. */
function catalogues({ openalex = 'ok' as Answer, crossref = 'ok' as Answer } = {}) {
  asked = [];
  vi.stubGlobal('fetch', async (address: string) => {
    asked.push(address);
    const url = new URL(address), alex = url.host === 'api.openalex.org', state = alex ? openalex : crossref;
    if (state === 'down') throw new TypeError('Failed to fetch');
    if (state !== 'ok') return new Response('{}', { status: state });
    const which = alex ? (url.searchParams.get('filter')?.includes('countries:NP') ? recorded.by : recorded.about) : url.searchParams.get('filter')?.includes('prefix:10.3126') ? recorded.nepjol : recorded.everything;
    return Response.json(which);
  });
}
let count = 0;
/** A new author each time, so that no test is answered from memory. */
const ask = (more: Partial<PaperQuery> = {}) => { const run = findPapers({ topic: 'construction delay', author: `T${count++}`, scope: 'both', ...more }); void run.catch(() => {}); return vi.runAllTimersAsync().then(() => run); };
beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

describe('finding papers', () => {
  it('joins the catalogues without repeats, free ones first', async () => {
    catalogues();
    const { papers, sources } = await ask();
    if (process.env.EXAMPLE) writeFileSync('tools/papers/example.json', `${JSON.stringify(papers, null, 1)}\n`);
    expect(papers).toHaveLength(10);
    expect(new Set(papers.map((p) => p.doi ?? p.id)).size).toBe(10);
    const free = papers.map((p) => !!p.free);
    expect(free).toEqual([...free].sort((a, b) => Number(b) - Number(a)));
    expect(sources).toEqual([{ name: 'OpenAlex', state: 'ok', found: 9 }, { name: 'Nepal Journals Online', state: 'ok', found: 3 }]);
    expect(asked).toHaveLength(3);
  });
  it('fills in what one catalogue leaves out', async () => {
    catalogues();
    const lumbini = (await ask()).papers.find((p) => p.doi === '10.3126/ljbe.v12i1.70319')!;
    // OpenAlex had no pages here, and Crossref did.
    expect(lumbini).toMatchObject({ pages: '30-40', volume: '12', nepjol: true, free: { pdf: true }, authors: [{ family: 'Nepal', given: 'Pramshu' }] });
    expect(lumbini.abstract).toMatch(/^Purpose: This study aims/);
  });
  it('goes on with Crossref when OpenAlex has reached its limit, and drops papers from elsewhere', async () => {
    catalogues({ openalex: 429 });
    const { papers, sources } = await ask();
    expect(sources.map((s) => `${s.name} ${s.state}`)).toEqual(['OpenAlex busy', 'Nepal Journals Online ok', 'Crossref ok']);
    expect(papers.map((p) => p.title)).not.toContain('Construction delay insurance');
    expect(papers).toHaveLength(5);
    // The college that was filed as a writer is gone, but it shows the paper comes from Nepal.
    expect(papers.find((p) => p.doi?.startsWith('10.24321'))).toMatchObject({ authors: [{ name: 'Bhawani Dhakal' }], byNepal: true });
  });
  it('still answers when Crossref is down, and says so when everything is', async () => {
    catalogues({ crossref: 'down' });
    expect((await ask()).sources[1]).toMatchObject({ state: 'failed', found: 0 });
    catalogues({ openalex: 'down', crossref: 503 });
    await expect(ask()).rejects.toThrow('OpenAlex: failed');
  });
  it('asks only the catalogues a choice needs', async () => {
    for (const [scope, hosts] of [['about', 2], ['by', 1], ['nepjol', 1]] as const) { catalogues(); await ask({ scope }); expect(asked.length, scope).toBe(hosts); }
  });
  it('remembers a full answer, but not a partial one', async () => {
    catalogues();
    const q: PaperQuery = { topic: 'memory', scope: 'about' };
    await ask({ ...q, author: 'same' }); await ask({ ...q, author: 'same' });
    expect(asked).toHaveLength(2);
    catalogues({ openalex: 429 });
    await ask({ ...q, author: 'other' }); const once = asked.length; await ask({ ...q, author: 'other' });
    expect(asked.length).toBe(once * 2);
  });
  it('stops when asked to', async () => {
    catalogues();
    const stop = new AbortController();
    stop.abort(new Error('changed my mind'));
    const run = findPapers({ topic: 'x', scope: 'both' }, stop.signal);
    void run.catch(() => {});
    await vi.runAllTimersAsync();
    await expect(run).rejects.toThrow('changed my mind');
  });
});

describe('questions to the catalogues', () => {
  it('keeps words and phrases, and nothing that changes the search', () => {
    expect(words('"road delay" AND (cost:overrun) | OR -x*')).toBe('"road delay" and cost overrun or -x');
    expect(words('भूकम्प जोखिम')).toBe('भूकम्प जोखिम');
    expect(words('"" () :')).toBe('');
  });
  it('builds the addresses', () => {
    const a = new URL(openAlexUrl({ topic: 'landslide', author: 'Dahal', scope: 'both', since: 2020 }, false)).searchParams;
    expect([a.get('search.title_and_abstract'), a.get('filter')]).toEqual(['landslide', 'authorships.countries:NP,raw_author_name.search:Dahal,publication_year:>2019']);
    const b = new URL(openAlexUrl({ topic: 'landslide', scope: 'both', page: 3 }, true)).searchParams;
    expect([b.get('search.title_and_abstract'), b.get('filter'), b.get('page')]).toEqual(['(landslide) AND (Nepal OR Nepali OR Nepalese OR Kathmandu)', null, '3']);
    const c = new URL(crossrefUrl({ topic: 'landslide', scope: 'both', since: 2020, page: 2 })).searchParams;
    expect([c.get('query.bibliographic'), c.get('filter'), c.get('offset')]).toEqual(['landslide', 'prefix:10.3126,from-pub-date:2020', '25']);
  });
});

describe('cleaning records', () => {
  it('turns markup into plain words', () => {
    expect(plain('<jats:p>\r\n Soil &amp;amp; <i>water</i> CO<sub>2</sub> &#8211; p &lt; 0.05</jats:p>')).toBe('Soil & water CO2 – p < 0.05');
    expect(plain('A<script>alert(1)</script>')).not.toContain('<');
    expect(unfold({ delay: [1], Road: [0], 'far': [99999] })).toBe('Road delay');
  });
  it('makes links only from web addresses', () => {
    const p = fromOpenAlex({ id: 'https://openalex.org/W1', display_name: 'T', open_access: { is_oa: true, oa_url: 'javascript:alert(1)' }, primary_location: { landing_page_url: 'data:text/html,x' } })!;
    expect([p.free, p.url]).toEqual([undefined, 'https://openalex.org/W1']);
  });
  it('warns about withdrawn papers and copied journals', () => {
    expect(fromOpenAlex({ id: 'x', display_name: 'T', is_retracted: true })!.warning).toBe('retracted');
    expect(fromOpenAlex({ id: 'x', display_name: 'T', primary_location: { source: { is_suspected_hijacked: true } } })!.warning).toBe('hijacked');
  });
  it('lives with empty records', () => {
    expect(fromOpenAlex({ id: 'x' })).toBeNull();
    expect(fromCrossref({ DOI: '10.1000/a' })).toBeNull();
    expect(fromCrossref({ DOI: '10.1000/A', title: ['T'] })).toMatchObject({ id: '10.1000/a', authors: [], cited: 0 });
  });
  const one = (more: Partial<Paper>): Paper => ({ id: Math.random().toString(), title: 'Rainfall thresholds for landslides in Nepal', authors: [], kind: 'article', cited: 0, byNepal: false, nepjol: false, ...more });
  it('joins a preprint with its journal version, but not two editorials', () => {
    expect(merge([[one({ year: 2020, doi: '10.1/a', kind: 'preprint', free: { url: 'https://x.org', pdf: false } })], [one({ year: 2021, doi: '10.1/b', title: 'Rainfall Thresholds for Landslides in Nepal.' })]])).toHaveLength(1);
    expect(merge([[one({ year: 2010 })], [one({ year: 2021 })]])).toHaveLength(2);
    expect(merge([[one({ title: 'Editorial', year: 2020 })], [one({ title: 'Editorial', year: 2020 })]])).toHaveLength(2);
  });
});

describe('citations', () => {
  const papers = example as Paper[], find = (start: string) => papers.find((p) => p.title.startsWith(start))!;
  it('APA', () => {
    expect(apa(find('An assessment'))).toBe('Giri, O. P., Pahari, A., & Lamichhane, B. D. (2025). An assessment of construction delay management: A Nepalese perspective. Edelweiss Applied Science and Technology, 9(5), 2157–2168. https://doi.org/10.55214/25768484.v9i5.7420');
    expect(apa(find('Analysis of Construction'))).toBe('Shrestha, A. K., & Adhikari, S. (2025). Analysis of Construction Delay Factors: A Case Study of Ghiring Rural Municipality, Nepal. OODBODHAN, 8, 57–67. https://doi.org/10.3126/oodbodhan.v8i1.81247');
    expect(apa({ ...find('An assessment'), authors: [], year: undefined, where: undefined, volume: undefined, issue: undefined, pages: undefined, doi: undefined, url: undefined })).toBe('An assessment of construction delay management: A Nepalese perspective. (n.d.).');
    const many = apa({ ...find('An assessment'), authors: Array.from({ length: 23 }, (_, i) => ({ name: `Writer${i}` })) });
    expect(many).toContain('Writer18, . . . Writer22. (2025)');
  });
  it.each([['Om Prakash Giri', 'Giri', 'Om Prakash'], ['Ludwig van der Berg', 'van der Berg', 'Ludwig'], ['니르멀', '니르멀', ''], ['रमेश शर्मा', 'रमेश शर्मा', ''], ['Dahal, R. K.', 'Dahal', 'R. K.'], ['Sita', 'Sita', '']])('names: %s', (name, family, given) => {
    expect(nameParts({ name })).toEqual({ family, given });
  });
  it('writes a name once when a journal gives it in two scripts', () => {
    expect(nameParts({ name: 'टंकप्रसाद Tankaprasad पन्थ Panth', given: 'टंकप्रसाद Tankaprasad', family: 'पन्थ Panth' })).toEqual({ family: 'Panth', given: 'Tankaprasad' });
  });
  it('RIS and BibTeX', () => {
    const one = ris([find('An opinion')]);
    expect(one.split('\r\n')).toEqual(expect.arrayContaining(['TY  - JOUR', 'AU  - Nepal, Pramshu', 'PY  - 2024', 'SP  - 30', 'EP  - 40', 'DO  - 10.3126/ljbe.v12i1.70319', 'ER  - ']));
    const tex = bibtex([find('An opinion'), find('An opinion'), { ...find('An opinion'), title: 'R&D at 50% {x}' }]);
    expect(tex).toContain('@article{nepal2024opinion,'); expect(tex).toContain('@article{nepal2024opinionb,'); expect(tex).toContain('R\\&D at 50\\% \\{x\\}'); expect(tex).toContain('pages = {30--40}');
  });
});

describe('requests for papers', () => {
  it.each([
    ['landslide ko research paper khoja', { topic: 'landslide' }], ['papers about momo in nepal', { topic: 'momo' }], ['2020 pachi ko hydropower research', { topic: 'hydropower', since: 2020 }],
    ['research on road safety since 2015', { topic: 'road safety', since: 2015 }], ['earthquake papers written by dahal', { topic: 'earthquake', author: 'dahal' }], ['भूकम्प सम्बन्धी अनुसन्धान', { topic: 'भूकम्प' }], ['research paper khoja', { topic: '' }],
    ['scan paper', null], ['paper lai pdf banau', null], ['a4 paper size', null], ['toilet paper', null], ['landslide', null],
  ])('%s', (raw, want) => expect(readAsked(raw)).toEqual(want));
});
