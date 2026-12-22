import type { EngineAdapter, Paper, PaperQuery, PaperResults } from '@badda/core';
import { merge } from './clean';
import { crossrefUrl, fromCrossref, isNepal, type Item } from './crossref';
import { PER_PAGE, fromOpenAlex, openAlexUrl, type Work } from './openalex';

class Busy extends Error {}
const PATIENCE = 20_000;

async function read(url: string, signal?: AbortSignal): Promise<unknown> {
  const stop = new AbortController(), timer = setTimeout(() => stop.abort(new Error('too slow')), PATIENCE), quit = () => stop.abort(signal?.reason);
  signal?.addEventListener('abort', quit);
  try {
    const answer = await fetch(url, { signal: stop.signal, credentials: 'omit', referrerPolicy: 'no-referrer' });
    if (answer.status === 429) throw new Busy('limit reached');
    if (!answer.ok) throw new Error(`answered ${answer.status}`);
    return await answer.json();
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', quit);
  }
}
const some = (list: (Paper | null)[]) => list.filter((p): p is Paper => p !== null);

/** Crossref asks for one search a second, and one at a time. */
let queue: Promise<unknown> = Promise.resolve();
function crossref(q: PaperQuery, everything: boolean, signal?: AbortSignal): Promise<{ papers: Paper[]; full: boolean }> {
  const turn = queue.then(async () => {
    signal?.throwIfAborted();
    const { message } = await read(crossrefUrl(q, everything), signal) as { message: { items: Item[] } };
    const papers = some(message.items.map(fromCrossref));
    return { papers: everything ? papers.filter(isNepal) : papers, full: message.items.length >= PER_PAGE };
  });
  queue = turn.catch(() => {}).then(() => new Promise((next) => setTimeout(next, 1100)));
  return turn;
}
async function openAlex(q: PaperQuery, about: boolean, signal?: AbortSignal) {
  const { results } = await read(openAlexUrl(q, about), signal) as { results: Work[] };
  return { papers: some(results.map(fromOpenAlex)), full: results.length >= PER_PAGE };
}

/** The last answers, so that going back and forth costs nothing. */
const kept = new Map<string, PaperResults>();

export async function findPapers(q: PaperQuery, signal?: AbortSignal): Promise<PaperResults> {
  const key = JSON.stringify([q.topic.trim().toLowerCase(), q.author?.trim().toLowerCase(), q.scope, q.since, q.page ?? 1]);
  const known = kept.get(key);
  if (known) return known;

  const asks: { name: string; run: () => Promise<{ papers: Paper[]; full: boolean }> }[] = [];
  if (q.scope !== 'nepjol') {
    if (q.scope !== 'by') asks.push({ name: 'OpenAlex', run: () => openAlex(q, true, signal) });
    if (q.scope !== 'about') asks.push({ name: 'OpenAlex', run: () => openAlex(q, false, signal) });
  }
  const nepjol = { name: 'Nepal Journals Online', run: () => crossref(q, false, signal) };
  // Its journals also print papers from abroad, so "by people in Nepal" only uses it when nothing else answers.
  if (q.scope !== 'by') asks.push(nepjol);
  const settle = (list: typeof asks) => Promise.all(list.map(async ({ name, run }) => {
    try { return { name, state: 'ok' as const, ...await run() }; } catch (error) {
      signal?.throwIfAborted();
      return { name, state: error instanceof Busy ? 'busy' as const : 'failed' as const, papers: [] as Paper[], full: false };
    }
  }));
  const answers = await settle(asks);
  // OpenAlex allows a small number of free searches for each internet address, and phones often share one.
  if (q.scope !== 'nepjol' && !answers.some((a) => a.name === 'OpenAlex' && a.state === 'ok')) answers.push(...await settle([...(q.scope === 'by' ? [nepjol] : []), { name: 'Crossref', run: () => crossref(q, true, signal) }]));
  if (answers.every((a) => a.state !== 'ok')) throw new Error(answers.map((a) => `${a.name}: ${a.state}`).join(', '));

  const names = [...new Set(answers.map((a) => a.name))];
  const results: PaperResults = {
    papers: merge(answers.map((a) => a.papers)), more: answers.some((a) => a.full) && (q.page ?? 1) < 8,
    sources: names.map((name) => { const mine = answers.filter((a) => a.name === name); return { name, state: mine.find((a) => a.state !== 'ok')?.state ?? 'ok', found: mine.reduce((n, a) => n + a.papers.length, 0) }; }),
  };
  // Only a full answer is worth keeping: a busy catalogue may be back in a minute.
  if (results.sources.every((s) => s.state === 'ok')) {
    kept.set(key, results);
    if (kept.size > 30) kept.delete(kept.keys().next().value!);
  }
  return results;
}

/** Asks open catalogues of research and joins what they say. The only engine that needs the internet every time. */
export const paperCatalogues: EngineAdapter<'papers'> = {
  slot: 'papers',
  info: { id: 'catalogues', version: '1', name: 'OpenAlex and Crossref', licence: 'Apache-2.0', downloadBytes: 0 },
  supports: () => true,
  load: async () => ({ run: findPapers }),
};
