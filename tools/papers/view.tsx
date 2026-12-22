import { useSignal } from '@preact/signals';
import { useEffect, useRef } from 'preact/hooks';
import type { Lang, Localized, Paper, PaperQuery, PaperResults, ToolViewProps } from '@badda/core';
import { CiteIcon, CopyIcon, DoneIcon, DownloadIcon, OpenPageIcon, PlayIcon, SaveIcon, SearchIcon, WarningIcon } from '@badda/ui';
import { apa, bibtex, ris } from './cite';
import { SCOPES } from './read';
import { ORDER, SCOPE, STATE, TEXT } from './words';

const SHELF = 'papers.saved', MOST = 300;
const fill = (text: Localized, lang: Lang, values: Record<string, string | number>) => text[lang].replace(/\{(\w+)\}/g, (all, k: string) => String(values[k] ?? all));
type Order = keyof typeof ORDER;

export function View({ slots, ctx, lang, say }: ToolViewProps) {
  const { settings, files, copy } = ctx.platform;
  const tab = useSignal<'find' | 'list'>('find');
  const topic = useSignal(String(slots.topic ?? '')), author = useSignal(String(slots.author ?? '')), since = useSignal(String(slots.since ?? ''));
  const scope = useSignal<PaperQuery['scope']>('both'), order = useSignal<Order>('best'), onlyFree = useSignal(false);
  const found = useSignal<(PaperResults & { query: PaperQuery | null; engine: string }) | null>(null);
  const busy = useSignal(false), copied = useSignal(''), full = useSignal(false);
  const shelf = useSignal<Paper[]>(loadShelf(settings.get(SHELF)));
  const job = useRef(new AbortController());

  const year = since.value.trim() ? Number(since.value) : undefined, yearOk = year === undefined || (Number.isInteger(year) && year > 1800 && year < 2200);
  const ready = !!(topic.value.trim() || author.value.trim()) && yearOk;

  async function search(more = false) {
    if (!more && !ready) return;
    job.current.abort();
    const { signal } = (job.current = new AbortController());
    const before = more ? found.value : null;
    const query: PaperQuery = before?.query ? { ...before.query, page: (before.query.page ?? 1) + 1 } : { topic: topic.value.trim(), author: author.value.trim() || undefined, scope: scope.value, since: year };
    busy.value = true;
    if (!more) found.value = null;
    say('papers-searching');
    try {
      const { value, engine } = await ctx.engines.run('papers', query, signal);
      if (signal.aborted) return;
      const seen = new Set(before?.papers.map((p) => p.id)), papers = [...(before?.papers ?? []), ...value.papers.filter((p) => !seen.has(p.id))];
      found.value = { ...value, papers, query, engine: engine.name };
      say(papers.length ? 'papers-found' : 'papers-none', { n: String(papers.length) });
    } catch (error) {
      if (signal.aborted) return;
      console.warn(error);
      say(ctx.platform.capabilities().has('online') ? 'papers-failed' : 'papers-offline');
    } finally {
      if (!signal.aborted) busy.value = false;
    }
  }
  // A request such as "landslide ko research paper khoja" already says what to look for.
  useEffect(() => {
    if (slots.topic || slots.author) void search();
    return () => job.current.abort();
  }, []);

  async function example() {
    job.current.abort();
    busy.value = false;
    const { default: papers } = await import('./example.json');
    found.value = { papers: papers as Paper[], sources: [], more: false, query: null, engine: '' };
    say('open');
  }
  function toggle(p: Paper) {
    const has = shelf.value.some((s) => s.id === p.id);
    full.value = !has && shelf.value.length >= MOST;
    if (full.value) return;
    // Summaries are long, and the shelf shares a small space with everything else Badda remembers.
    const { abstract: _, ...rest } = p;
    void _;
    shelf.value = has ? shelf.value.filter((s) => s.id !== p.id) : [rest, ...shelf.value];
    settings.set(SHELF, JSON.stringify(shelf.value));
  }
  const share = async (key: string, text: string) => { await copy(text); copied.value = key; };
  const save = (name: string, type: string, text: string) => files.save(new File([text], name, { type }));

  const results = found.value, free = results?.papers.filter((p) => p.free) ?? [];
  const listed = (onlyFree.value ? free : results?.papers ?? []).slice();
  if (order.value === 'new') listed.sort((a, b) => (b.year ?? 0) - (a.year ?? 0));
  if (order.value === 'cited') listed.sort((a, b) => b.cited - a.cited);
  const card = (p: Paper) => <Card key={p.id} p={p} lang={lang} kept={shelf.value.some((s) => s.id === p.id)} toggle={() => toggle(p)} copied={copied.value === p.id} cite={() => share(p.id, apa(p))} />;
  const text = (label: Localized, signal: typeof topic, wide = false, bad = false) => (
    <label class={wide ? 'field wide' : 'field'}><span>{label[lang]}</span><input type="text" autocomplete="off" inputMode={signal === since ? 'numeric' : 'text'} value={signal.value} aria-invalid={bad} onInput={(e) => (signal.value = e.currentTarget.value)} /></label>
  );

  return (
    <>
      <div class="pair" role="group" aria-label={TEXT.scope[lang]}>
        {(['find', 'list'] as const).map((k) => <button key={k} type="button" aria-pressed={tab.value === k} onClick={() => (tab.value = k)}>{TEXT[k][lang]}{k === 'list' && shelf.value.length > 0 && ` (${shelf.value.length})`}</button>)}
      </div>
      {full.value && <p class="problem" role="alert">{TEXT.full[lang]}</p>}
      {tab.value === 'find' ? (
        <>
          <form onSubmit={(e) => { e.preventDefault(); void search(); }}>
            <div class="fields">
              {text(TEXT.topic, topic, true)}
              <label class="field wide"><span>{TEXT.scope[lang]}</span><select value={scope.value} onChange={(e) => (scope.value = e.currentTarget.value as PaperQuery['scope'])}>{SCOPES.map((s) => <option key={s} value={s}>{SCOPE[s][lang]}</option>)}</select></label>
              {text(TEXT.author, author)}
              {text(TEXT.since, since, false, !yearOk)}
            </div>
            <div class="actions"><button class="main" disabled={!ready || busy.value}><SearchIcon />{TEXT.go[lang]}</button></div>
          </form>
          {busy.value && <progress />}
          {!busy.value && !results && (
            <>
              <p class="note">{TEXT.private[lang]}</p>
              <div class="actions"><button type="button" onClick={example}><PlayIcon />{TEXT.example[lang]}</button></div>
            </>
          )}
          {results && results.papers.length > 0 && (
            <>
              {!results.query && <p class="note">{TEXT.saved[lang]}</p>}
              <div class="fields">
                <label class="field wide"><span>{TEXT.order[lang]}</span><select value={order.value} onChange={(e) => (order.value = e.currentTarget.value as Order)}>{(Object.keys(ORDER) as Order[]).map((o) => <option key={o} value={o}>{ORDER[o][lang]}</option>)}</select></label>
                <label class="inline wide"><input type="checkbox" checked={onlyFree.value} onChange={(e) => (onlyFree.value = e.currentTarget.checked)} />{TEXT.onlyFree[lang]} ({free.length})</label>
              </div>
            </>
          )}
          {results?.sources.map((s) => s.state !== 'ok' && <p class="note" key={s.name}>{fill(STATE[s.state], lang, { name: s.name })}</p>)}
          {results && results.papers.length > 0 && !listed.length && <p class="note">{TEXT.none[lang]}</p>}
          {listed.length > 0 && <ul class="papers">{listed.map(card)}</ul>}
          {results?.more && <div class="actions"><button type="button" disabled={busy.value} onClick={() => search(true)}>{TEXT.more[lang]}</button></div>}
          {results?.engine && <dl class="facts"><div><dt>{TEXT.engine[lang]}</dt><dd>{results.engine}</dd></div></dl>}
        </>
      ) : !shelf.value.length ? <p class="note">{TEXT.empty[lang]}</p> : (
        <>
          <div class="actions">
            <button type="button" onClick={() => share('all', shelf.value.map(apa).sort((a, b) => a.localeCompare(b)).join('\n\n'))}>{copied.value === 'all' ? <DoneIcon /> : <CopyIcon />}{(copied.value === 'all' ? TEXT.copied : TEXT.apa)[lang]}</button>
            <button type="button" onClick={() => save('badda-papers.ris', 'application/x-research-info-systems', ris(shelf.value))}><DownloadIcon />{TEXT.ris[lang]}</button>
            <button type="button" onClick={() => save('badda-papers.bib', 'application/x-bibtex', bibtex(shelf.value))}><DownloadIcon />{TEXT.bib[lang]}</button>
          </div>
          <p class="note">{TEXT.check[lang]}</p>
          <ul class="papers">{shelf.value.map(card)}</ul>
        </>
      )}
    </>
  );
}

function loadShelf(saved: string | undefined): Paper[] {
  try {
    const list: unknown = JSON.parse(saved ?? '[]');
    return Array.isArray(list) ? list.filter((p): p is Paper => typeof p?.id === 'string' && typeof p.title === 'string' && Array.isArray(p.authors)) : [];
  } catch { return []; }
}

const Out = ({ to, children, ...rest }: { to: string; children: preact.ComponentChildren; class?: string }) => <a href={to} target="_blank" rel="noopener noreferrer" {...rest}>{children}</a>;

function Card({ p, lang, kept, toggle, copied, cite }: { p: Paper; lang: Lang; kept: boolean; toggle: () => void; copied: boolean; cite: () => void }) {
  const names = p.authors.slice(0, 3).map((a) => a.name).join(', '), others = p.authors.length - 3;
  return (
    <li class="paper">
      <h3>{p.title}</h3>
      <p>{names}{others > 0 && ` ${fill(TEXT.others, lang, { n: others })}`}</p>
      <p class="quiet">{[p.where, p.year].filter(Boolean).join(', ')}{p.cited > 0 && `. ${fill(TEXT.cited, lang, { n: p.cited })}`}</p>
      {p.warning && <p class="problem"><WarningIcon size={18} /> {TEXT[p.warning][lang]}</p>}
      {(p.free || p.byNepal) && <p class="tags">{p.free && <span class="numbers-kind">{TEXT.free[lang]}</span>}{p.byNepal && <span class="files-kind">{TEXT.from[lang]}</span>}</p>}
      {p.abstract && <details><summary>{TEXT.abstract[lang]}</summary><p>{p.abstract}</p></details>}
      <div class="row">
        {p.free ? <Out to={p.free.url}><OpenPageIcon size={20} />{TEXT.read[lang]}{p.free.pdf && ' (PDF)'}</Out> : p.url && <Out to={p.url}><OpenPageIcon size={20} />{TEXT.page[lang]}</Out>}
        <button type="button" onClick={cite}>{copied ? <DoneIcon size={20} /> : <CiteIcon size={20} />}{(copied ? TEXT.copied : TEXT.cite)[lang]}</button>
        <button type="button" aria-pressed={kept} onClick={toggle}>{kept ? <DoneIcon size={20} /> : <SaveIcon size={20} />}{(kept ? TEXT.kept : TEXT.keep)[lang]}</button>
      </div>
    </li>
  );
}
