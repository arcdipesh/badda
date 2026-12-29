import { useSignal } from '@preact/signals';
import type { ComponentChildren } from 'preact';
import { useEffect, useMemo } from 'preact/hooks';
import { openTable, type Distribution, type StatsAnswer, type StatsTask, type TableProblem, type TableText, type ToolViewProps } from '@badda/core';
import { AddFileIcon, CopyIcon, DoneIcon, PlayIcon, WarningIcon } from '@badda/ui';
import { Bars, Curve, Groups, Histogram, Lines, Scatter } from './charts';
import type { Task } from './read';
import { EXAMPLE } from './sample';
import { inOrder, only, readTable, toNumber, together, type Column } from './table';
import { ALPHA, CHECKS, DISTS, FINDINGS, HEADS, LABELS, PROBLEMS, TASKS, TEXT, WAY, say } from './words';

type Good = Extract<StatsAnswer, { ok: true }>;
interface Find { dist: Distribution; find: string; at: string; to: string }
/** The question that was asked, kept with its answer so that the two never drift apart. */
interface Asked { task: Task; title?: string; yes?: string; ranked?: boolean; find?: Find; run: StatsTask[]; names: string[]; lists: number[][]; table?: { rows: string[]; columns: string[]; counts: number[][] } }

const minus = (text: string) => text.replace('-', '−');
/** 0.054687499999999 is 0.0546875 with dust on it. Off it comes, so that halves round up. */
const exact = (v: number) => Number(v.toPrecision(13));
/** Enough digits to use, not so many that they hide the point. */
export function num(raw: number | undefined): string {
  if (raw === undefined || Number.isNaN(raw)) return '–';
  if (!Number.isFinite(raw)) return raw > 0 ? '∞' : '−∞';
  const v = exact(raw);
  const size = Math.abs(v);
  if (Number.isInteger(v) && size < 1e15) return minus(v.toLocaleString('en-IN'));
  if (size >= 1e15 || size < 1e-4) return minus(v.toExponential(2));
  return minus(v.toLocaleString('en-IN', size >= 100 ? { maximumFractionDigits: 2 } : size >= 1 ? { maximumFractionDigits: 3 } : { maximumSignificantDigits: 3 }));
}
const pOnly = (p: number) => (p < 0.001 ? '< 0.001' : p.toFixed(Math.abs(p - 0.05) < 0.005 ? 4 : 3));
const pText = (p: number) => (p < 0.001 ? '<\u00a00.001' : `=\u00a0${pOnly(p)}`);
type Row = Record<string, number>;
/** Answers that most likely mean yes. */
const YES = /^(yes|y|1|true|pass(ed)?|ho|cha|हो|छ|हुन्छ)$/i;
const LEVELS = [0.9, 0.95, 0.99];
const DATA_TASKS: Task[] = ['summary', 'compare', 'paired', 'twoway', 'repeated', 'yesno', 'relation', 'counts', 'survey'];

export function View({ slots, opened, ctx, lang }: ToolViewProps) {
  const task = useSignal<Task>(typeof slots.task === 'string' && slots.task in TASKS ? slots.task as Task : 'summary');
  const text = useSignal(String(slots.data ?? ''));
  const named = useSignal<boolean | undefined>(undefined);
  const wrong = useSignal<TableProblem | null>(null);
  /** An Excel file can have several. */
  const sheets = useSignal<TableText[]>([]), sheet = useSignal(0);
  /** Columns the person picked, by name. Anything not picked follows the data. */
  const picks = useSignal<Record<string, string | string[]>>({});
  const ranks = useSignal(false), level = useSignal(0.95);
  const chance = useSignal({ dist: 'normal' as Distribution, find: 'below', params: ['0', '1'], at: '1.96', to: '2', p: '0.95' });
  const plan = useSignal({ population: String(slots.population ?? ''), margin: '5', share: '50' });
  const shown = useSignal<{ asked: Asked; answers: StatsAnswer[]; engine: string; level: number } | null>(null);
  const copied = useSignal(false);

  const table = useMemo(() => readTable(text.value, named.value), [text.value, named.value]);
  const columns = table?.columns ?? [], numeric = columns.filter((c) => c.numeric);
  // Groups need answers that repeat.
  const grouping = columns.filter((c) => c.answers.length > 1 && c.answers.length <= 20 && c.answers.length < c.cells.filter(Boolean).length)
    .sort((a, b) => Number(a.numeric) - Number(b.numeric) || (a.numeric ? a.answers.length - b.answers.length : 0));
  const pick = (key: string, list: Column[], start = 0) => list.find((c) => c.name === picks.value[key]) ?? list[Math.min(start, list.length - 1)];
  const pickMany = (key: string, list: Column[], start: Column[]) => { const chosen = picks.value[key]; return Array.isArray(chosen) ? list.filter((c) => chosen.includes(c.name)) : start; };

  /* ---- what the chosen boxes mean ---- */
  const words = grouping.filter((c) => !c.numeric), wide = !words.length && numeric.length > 1;
  const value = pick('value', numeric), groupBy = picks.value.groups === '' || (picks.value.groups === undefined && wide) ? undefined : pick('groups', [...words, ...grouping.filter((c) => c.numeric && c !== value)]);
  const first = pick('first', numeric), second = pick('second', numeric.filter((c) => c !== first));
  const y = pick('y', numeric), xs = pickMany('xs', numeric.filter((c) => c !== y), numeric.filter((c) => c !== y).slice(0, 1));
  const byA = pick('byA', grouping.filter((c) => c !== value)), byB = pick('byB', grouping.filter((c) => c !== value && c !== byA));
  const pairOf = columns.filter((c) => c.answers.length === 2), answer = pick('answer', pairOf), yes = answer && (answer.answers.includes(picks.value.yes as string) ? picks.value.yes as string : answer.answers.find((a) => YES.test(a.trim())) ?? inOrder(answer.answers)[1]!);
  const drivers = pickMany('drivers', numeric.filter((c) => c !== answer), numeric.filter((c) => c !== answer).slice(0, 1));
  const across = pick('across', grouping), down = picks.value.down === '' ? undefined : pick('down', grouping.filter((c) => c !== across));
  // Ratings are small whole numbers on one shared scale.
  const ratings = numeric.filter((c) => only(c).every((v) => Number.isInteger(v) && v >= 0 && v <= 10));
  const times = pickMany('times', numeric, ratings.length > 2 ? ratings : numeric);
  const items = pickMany('items', numeric, ratings.length > 1 ? ratings : numeric.slice(0, 1));
  const highest = items.length ? Math.max(...items.flatMap(only)) : 5, top = Number(picks.value.top ?? Math.max(highest, highest <= 5 ? 5 : highest <= 7 ? 7 : 10));

  const asked = ((): Asked | { need: ComponentChildren } | null => {
    const at = level.value, need = (what: keyof typeof TEXT) => ({ need: say(TEXT.need, lang, { what: TEXT[what][lang] }) });
    if (task.value === 'chance') {
      const { dist, find, params, at: a, to, p } = chance.value, set = DISTS[dist].params.map((_, i) => toNumber(params[i] ?? '') ?? NaN);
      const below = (v: string): StatsTask => ({ op: 'below', dist, params: set, at: toNumber(v) ?? NaN });
      return { task: 'chance', find: chance.value, names: [], lists: [set], run: find === 'inverse' ? [{ op: 'value', dist, params: set, p: toNumber(p) ?? NaN }] : find === 'between' ? [below(a), below(to)] : [below(a)] };
    }
    if (task.value === 'sample') {
      const many = toNumber(plan.value.population);
      return { task: 'sample', names: [], lists: [], run: [{ op: 'sample-size', level: at, margin: (toNumber(plan.value.margin) ?? NaN) / 100, share: (toNumber(plan.value.share) ?? NaN) / 100, population: many === null ? undefined : many ?? NaN }] };
    }
    if (!table) return null;
    switch (task.value) {
      case 'summary': return value ? { task: 'summary', names: [value.name], lists: [only(value)], run: [{ op: 'describe', x: only(value), level: at }] } : need('needNumber');
      case 'compare': {
        if (!value || (!groupBy && numeric.length < 2)) return need('needGroups');
        const names = groupBy ? inOrder(groupBy.answers) : numeric.map((c) => c.name);
        const lists = groupBy ? names.map((g) => value.numbers.filter((v, i): v is number => v !== null && groupBy.cells[i] === g)) : numeric.map(only);
        const keep = names.map((_, i) => i).filter((i) => lists[i]!.length), [n, g] = [keep.map((i) => names[i]!), keep.map((i) => lists[i]!)];
        const each: StatsTask[] = g.map((x) => ({ op: 'describe', x, level: at }));
        const test: StatsTask = g.length === 2 ? { op: ranks.value ? 'mann-whitney' : 't-two', x: g[0]!, y: g[1]!, level: at } : { op: ranks.value ? 'kruskal' : 'anova', groups: g, level: at };
        return { task: 'compare', title: groupBy && say(TEXT.by, lang, { y: value.name, x: groupBy.name }), names: n, lists: g, run: [test, ...each] };
      }
      case 'paired': {
        if (!first || !second) return need('needTwo');
        const lists = together([first, second]);
        return { task: 'paired', names: [first.name, second.name], lists, run: [{ op: ranks.value ? 'wilcoxon' : 't-paired', x: lists[0]!, y: lists[1]!, level: at }, ...lists.map((x): StatsTask => ({ op: 'describe', x, level: at }))] };
      }
      case 'twoway': {
        if (!value || !byA || !byB) return need('needTwoGroups');
        const [A, B] = [inOrder(byA.answers), inOrder(byB.answers)], keep = value.numbers.flatMap((v, i) => (v !== null && byA.cells[i] && byB.cells[i] ? [i] : []));
        const used = (names: string[], c: Column) => names.filter((n) => keep.some((i) => c.cells[i] === n)), [a, b] = [used(A, byA), used(B, byB)];
        return { task: 'twoway', names: [value.name, byA.name, byB.name], lists: [], table: { rows: a, columns: b, counts: [] }, run: [{ op: 'anova-two', y: keep.map((i) => value.numbers[i]!), a: keep.map((i) => a.indexOf(byA.cells[i]!)), b: keep.map((i) => b.indexOf(byB.cells[i]!)), level: at }] };
      }
      case 'repeated': {
        if (times.length < 3) return need('needThree');
        const lists = together(times);
        return { task: 'repeated', ranked: ranks.value, names: times.map((c) => c.name), lists, run: [{ op: 'anova-repeated', times: lists, level: at }, ...lists.map((x): StatsTask => ({ op: 'describe', x, level: at }))] };
      }
      case 'yesno': {
        if (!answer || !yes || !drivers.length) return need('needYes');
        const keep = answer.cells.flatMap((v, i) => (v && drivers.every((c) => c.numbers[i] !== null) ? [i] : []));
        return { task: 'yesno', yes, names: [answer.name, ...drivers.map((c) => c.name)], lists: [], run: [{ op: 'logistic', y: keep.map((i) => Number(answer.cells[i] === yes)), x: drivers.map((c) => keep.map((i) => c.numbers[i]!)), level: at }] };
      }
      case 'relation': {
        if (!y || !xs.length) return need('needTwo');
        const lists = together([y, ...xs]), model: StatsTask = { op: 'regress', y: lists[0]!, x: lists.slice(1), level: at };
        return { task: 'relation', names: [y.name, ...xs.map((c) => c.name)], lists, run: xs.length === 1 ? [model, { op: 'correlate', x: lists[1]!, y: lists[0]!, level: at }] : [model] };
      }
      case 'counts': {
        if (!across) return need('needAnswers');
        const r = inOrder(across.answers), k = down ? inOrder(down.answers) : [''];
        const counts = r.map((a) => k.map((b) => across.cells.filter((v, i) => v === a && (!down || down.cells[i] === b)).length));
        return { task: 'counts', names: [across.name, ...(down ? [down.name] : [])], lists: [], table: { rows: r, columns: k, counts }, run: [down ? { op: 'chi-table', table: counts } : { op: 'chi-fit', observed: counts.flat() }] };
      }
      case 'survey': {
        if (!items.length) return need('needNumber');
        return { task: 'survey', names: items.map((c) => c.name), lists: items.map(only), run: [{ op: 'importance', items: items.map(only), top }, ...(items.length > 1 ? [{ op: 'reliability', items: together(items) } as StatsTask] : [])] };
      }
    }
  })();
  const ready = asked && 'run' in asked ? asked : null, key = ready && JSON.stringify([ready.run, ready.names, ready.find, ready.ranked, ready.yes, level.value]);

  useEffect(() => {
    copied.value = false;
    if (!ready) { shown.value = null; return; }
    let stale = false;
    const at = level.value;
    void Promise.all(ready.run.map((t) => ctx.engines.run('stats', t))).then((all) => {
      if (!stale) shown.value = { asked: ready, answers: all.map((r) => r.value), engine: all[0]!.engine.name, level: at };
    });
    return () => { stale = true; };
  }, [key]);

  async function open() {
    const [file] = await ctx.platform.files.pick({ accept: '.xlsx,.xls,.csv,.tsv,.txt,text/csv,text/plain,text/tab-separated-values' });
    if (file) await take(file);
  }
  useEffect(() => { if (opened?.[0]) void take(opened[0]); }, []);

  async function take(file: File) {
    const read = await openTable(file);
    if (typeof read === 'string') { wrong.value = read; return; }
    [sheets.value, sheet.value] = [read, 0];
    use(read[0]!.text);
    if (!readTable(read[0]!.text)) wrong.value = 'unread';
  }
  function use(data: string) {
    [wrong.value, named.value, picks.value, text.value] = [null, undefined, {}, data];
  }
  const set = (name: string, to: string | string[]) => (picks.value = { ...picks.value, [name]: to });

  /* ---- boxes ---- */
  const choose = (label: string, name: string, list: Column[], now: Column | undefined, extra?: string) => (
    <label class="field">
      <span>{label}</span>
      <select value={now?.name ?? ''} onChange={(e) => set(name, e.currentTarget.value)}>
        {list.map((c) => <option key={c.name} value={c.name}>{c.name}</option>)}
        {extra && <option value="">{extra}</option>}
      </select>
    </label>
  );
  const tick = (label: string, name: string, list: Column[], now: Column[]) => (
    <fieldset class="ticks">
      <legend>{label}</legend>
      {list.map((c) => (
        <label key={c.name}><input type="checkbox" checked={now.includes(c)} onChange={(e) => set(name, list.filter((k) => (k === c ? e.currentTarget.checked : now.includes(k))).map((k) => k.name))} />{c.name}</label>
      ))}
    </fieldset>
  );
  const box = (label: string, now: string, change: (v: string) => void) => (
    <label class="field"><span>{label}</span><input type="text" inputMode="decimal" autocomplete="off" value={now} aria-invalid={toNumber(now) === undefined} onInput={(e) => change(e.currentTarget.value)} /></label>
  );
  const list = (label: string, now: string, options: [string, string][], change: (v: string) => void) => (
    <label class="field"><span>{label}</span><select value={now} onChange={(e) => change(e.currentTarget.value)}>{options.map(([v, name]) => <option key={v} value={v}>{name}</option>)}</select></label>
  );
  const needsData = DATA_TASKS.includes(task.value), c = chance.value, p = plan.value;
  const odd = numeric.find((k) => k.odd);

  return (
    <>
      <div class="fields">
        {list(TEXT.task[lang], task.value, (Object.keys(TASKS) as Task[]).map((k) => [k, TASKS[k][lang]]), (v) => (task.value = v as Task))}
      </div>
      {needsData && (
        <>
          <label class="field data">
            <span>{TEXT.data[lang]}</span>
            <textarea rows={table ? 4 : 3} spellcheck={false} autocapitalize="off" value={text.value} onInput={(e) => { wrong.value = null; text.value = e.currentTarget.value; }} />
          </label>
          {!text.value && <p class="note">{TEXT.paste[lang]}</p>}
          {sheets.value.length > 1 && <div class="fields">{list(TEXT.sheet[lang], String(sheet.value), sheets.value.map(({ name }, i) => [String(i), name]), (v) => { sheet.value = Number(v); use(sheets.value[sheet.value]!.text); })}</div>}
          {wrong.value && <p class="problem" role="alert">{TEXT[wrong.value][lang]}</p>}
          <div class="actions">
            <button type="button" onClick={open}><AddFileIcon />{TEXT.open[lang]}</button>
            {!text.value ? <button type="button" onClick={() => { sheets.value = []; use(EXAMPLE); }}><PlayIcon />{TEXT.example[lang]}</button> : <button type="button" onClick={() => { sheets.value = []; use(''); }}>{TEXT.clear[lang]}</button>}
          </div>
          {!text.value && <p class="note">{TEXT.private[lang]}</p>}
          {table && (
            <p class="note">
              {say(TEXT.size, lang, { r: num(table.rows), c: num(columns.length) })}. {text.value === EXAMPLE && TEXT.made[lang]} {odd && say(TEXT.odd, lang, { n: num(odd.odd), c: odd.name })}
              <label class="inline"><input type="checkbox" checked={table.header} onChange={(e) => (named.value = e.currentTarget.checked)} />{TEXT.header[lang]}</label>
            </p>
          )}
        </>
      )}
      <div class="fields">
        {table && task.value === 'summary' && numeric.length > 1 && choose(TEXT.column[lang], 'value', numeric, value)}
        {table && task.value === 'compare' && ready && (
          <>
            {groupBy && choose(TEXT.value[lang], 'value', numeric, value)}
            {choose(TEXT.groups[lang], 'groups', [...words, ...grouping.filter((k) => k.numeric && k !== value)], groupBy, numeric.length > 1 ? TEXT.each[lang] : undefined)}
          </>
        )}
        {table && task.value === 'paired' && second && <>{choose(TEXT.first[lang], 'first', numeric, first)}{choose(TEXT.second[lang], 'second', numeric.filter((k) => k !== first), second)}</>}
        {table && ['compare', 'paired', 'repeated'].includes(task.value) && ready && list(TEXT.method[lang], ranks.value ? 'rank' : 'average', [['average', TEXT.average[lang]], ['rank', TEXT.rank[lang]]], (v) => (ranks.value = v === 'rank'))}
        {table && task.value === 'twoway' && ready && <>{choose(TEXT.value[lang], 'value', numeric, value)}{choose(TEXT.groups[lang], 'byA', grouping.filter((k) => k !== value), byA)}{choose(TEXT.andBy[lang], 'byB', grouping.filter((k) => k !== value && k !== byA), byB)}</>}
        {table && task.value === 'repeated' && numeric.length > 2 && tick(TEXT.times[lang], 'times', numeric, times)}
        {table && task.value === 'yesno' && answer && yes && <>{choose(TEXT.answer[lang], 'answer', pairOf, answer)}{list(TEXT.yes[lang], yes, answer.answers.map((a) => [a, a]), (v) => set('yes', v))}{tick(TEXT.using[lang], 'drivers', numeric.filter((k) => k !== answer), drivers)}</>}
        {table && task.value === 'relation' && numeric.length > 1 && <>{choose(TEXT.explain[lang], 'y', numeric, y)}{tick(TEXT.using[lang], 'xs', numeric.filter((k) => k !== y), xs)}</>}
        {table && task.value === 'counts' && across && <>{choose(TEXT.rows[lang], 'across', grouping, across)}{choose(TEXT.columns[lang], 'down', grouping.filter((k) => k !== across), down, TEXT.alone[lang])}</>}
        {table && task.value === 'survey' && numeric.length > 0 && <>{tick(TEXT.questions[lang], 'items', numeric, items)}{box(TEXT.top[lang], String(picks.value.top ?? top), (v) => set('top', v))}</>}
        {task.value === 'chance' && (
          <>
            {list(TEXT.dist[lang], c.dist, (Object.keys(DISTS) as Distribution[]).map((k) => [k, DISTS[k].name[lang]]), (v) => (chance.value = { ...c, dist: v as Distribution, params: DISTS[v as Distribution].params.map(([, start]) => start) }))}
            {DISTS[c.dist].params.map(([label], i) => box(label[lang], c.params[i] ?? '', (v) => (chance.value = { ...c, params: c.params.map((old, k) => (k === i ? v : old)) })))}
            {list(TEXT.find[lang], c.find, (['below', 'above', 'between', 'inverse'] as const).map((k) => [k, TEXT[k][lang]]), (v) => (chance.value = { ...c, find: v }))}
            {c.find === 'inverse' ? box(TEXT.prob[lang], c.p, (v) => (chance.value = { ...c, p: v })) : box(TEXT.at[lang], c.at, (v) => (chance.value = { ...c, at: v }))}
            {c.find === 'between' && box(TEXT.to[lang], c.to, (v) => (chance.value = { ...c, to: v }))}
          </>
        )}
        {task.value === 'sample' && <>{box(TEXT.population[lang], p.population, (v) => (plan.value = { ...p, population: v }))}{box(TEXT.margin[lang], p.margin, (v) => (plan.value = { ...p, margin: v }))}{box(TEXT.share[lang], p.share, (v) => (plan.value = { ...p, share: v }))}</>}
        {ready && !['chance', 'counts', 'survey'].includes(task.value) && list(TEXT.level[lang], String(level.value), LEVELS.map((l) => [String(l), `${Math.round(l * 100)}%`]), (v) => (level.value = Number(v)))}
      </div>
      {asked && 'need' in asked && <p class="note" role="status">{asked.need}</p>}
      {shown.value && <Outcome {...shown.value} lang={lang} copied={copied.value} copy={async (s) => { await ctx.platform.copy(s); copied.value = true; }} />}
    </>
  );
}

/** Rows of numbers under named columns. Wide ones scroll by themselves. */
const Grid = ({ head, rows }: { head: string[]; rows: ComponentChildren[][] }) => (
  <div class="grid" tabIndex={0}>
    <table>
      <thead><tr>{head.map((h, i) => <th key={i} scope="col">{h}</th>)}</tr></thead>
      <tbody>{rows.map((r, i) => <tr key={i}>{r.map((v, k) => (k ? <td key={k}>{v}</td> : <th key={k} scope="row">{v}</th>))}</tr>)}</tbody>
    </table>
  </div>
);

function Outcome({ asked, answers, engine, level, lang, copied, copy }: { asked: Asked; answers: StatsAnswer[]; engine: string; level: number; lang: 'en' | 'ne'; copied: boolean; copy: (text: string) => void }) {
  const bad = answers.find((a) => !a.ok && !(asked.task === 'survey' && a !== answers[0]));
  if (bad && !bad.ok) return <p class="problem" role="status">{PROBLEMS[bad.reason][lang]}</p>;
  const [main, ...rest] = answers as Good[], v = main!.values, { names } = asked, percent = String(Math.round(level * 100));
  const label = (k: string) => say(LABELS[k] ?? { en: k, ne: k }, lang, { l: percent }), sure = v.p !== undefined && v.p < 1 - level + 1e-12;
  const range = (a?: number, b?: number) => `${num(a)} ${lang === 'ne' ? 'देखि' : 'to'} ${num(b)}`, ci = (a?: number, b?: number) => `${percent}% CI [${num(a)}, ${num(b)}]`;
  const facts = (...keys: string[]): [string, string][] => keys.filter((k) => v[k] !== undefined).map((k) => [label(k), k === 'p' || k === 'rhoP' || k === 'fisher' ? pOnly(v[k]!) : num(v[k])]);
  let finding = '', report = '', numbers: [string, string][] = [], picture: ComponentChildren = null, more: ComponentChildren = null;
  const groupsChart = (name: string) => <Groups title={asked.title ?? names.join(', ')} name={name} words={{ each: TEXT.dot[lang], average: say(TEXT.mean, lang, { l: percent }) }} groups={names.map((n, i) => ({ name: n, x: asked.lists[i]!, mean: rest[i]!.values.mean!, low: rest[i]!.values.low, high: rest[i]!.values.high }))} />;

  switch (asked.task) {
    case 'summary': {
      finding = say(FINDINGS.summary, lang, { mean: num(v.mean), median: num(v.median) });
      report = `${names[0]}: M = ${num(v.mean)}, SD = ${num(v.sd)}, n = ${num(v.n)}${v.low === undefined ? '' : `, ${ci(v.low, v.high)}`}.`;
      numbers = [...facts('n', 'mean'), ...(v.low === undefined ? [] : [[label('range'), range(v.low, v.high)] as [string, string]]), ...facts('median', 'mode', 'sd', 'variance', 'se', 'cv', 'min', 'q1', 'q3', 'max', 'sum', 'skew', 'kurtosis')];
      if (v.n! > 1) picture = <Histogram x={asked.lists[0]!} name={names[0]!} title={TEXT.spread[lang]} />;
      break;
    }
    case 'compare': case 'paired': {
      const op = asked.run[0]!.op, two = names.length === 2, ranked = ['mann-whitney', 'wilcoxon', 'kruskal'].includes(op);
      const up = (ranked && two ? v.effect! : rest[0]!.values.mean! - (rest[1]?.values.mean ?? 0)) >= 0, [a, b] = up ? [names[0]!, names[1] ?? ''] : [names[1]!, names[0]!];
      finding = two ? say(sure ? (ranked ? FINDINGS.rankDiffer : FINDINGS.differ) : FINDINGS.same, lang, { a, b, d: num(Math.abs(v.diff ?? 0)), p: pText(v.p!) }) : say(sure ? FINDINGS.anyDiffer : FINDINGS.noneDiffer, lang, { p: pText(v.p!) });
      report = {
        't-two': () => `Welch's t-test: t(${num(v.df)}) = ${num(v.t)}, p ${pText(v.p!)}, difference = ${num(v.diff)}, ${ci(v.low, v.high)}, d = ${num(v.d)}.`,
        't-paired': () => `Paired t-test: t(${num(v.df)}) = ${num(v.t)}, p ${pText(v.p!)}, mean difference = ${num(v.diff)}, ${ci(v.low, v.high)}, d = ${num(v.d)}.`,
        'mann-whitney': () => `Mann-Whitney U = ${num(v.u)}, p ${pText(v.p!)}${v.exact ? ' (exact)' : ''}, rank-biserial r = ${num(v.effect)}.`,
        wilcoxon: () => `Wilcoxon signed-rank W = ${num(v.w)}, n = ${num(v.n)}, p ${pText(v.p!)}${v.exact ? ' (exact)' : ''}, rank-biserial r = ${num(v.effect)}.`,
        anova: () => `One-way ANOVA: F(${num(v.df1)}, ${num(v.df2)}) = ${num(v.f)}, p ${pText(v.p!)}, η² = ${num(v.eta2)}.`,
        kruskal: () => `Kruskal-Wallis H(${num(v.df)}) = ${num(v.h)}, p ${pText(v.p!)}, η² = ${num(v.effect)}.`,
      }[op as 'anova']();
      numbers = [...facts('diff'), ...(v.low === undefined ? [] : [[label('rangeDiff'), range(v.low, v.high)] as [string, string]]), ...facts('t', 'f', 'u', 'w', 'h'), ...(op === 'anova' ? [[label('df'), `${num(v.df1)}, ${num(v.df2)}`] as [string, string]] : facts('df')), ...facts('p', 'd', 'eta2', 'effect')];
      picture = groupsChart('');
      const apart = main!.rows!.slice(names.length);
      more = (
        <>
          <Grid head={['', 'n', HEADS.mean[lang], HEADS.sd[lang], HEADS.median[lang]]} rows={names.map((n, i) => { const r = main!.rows![i]!; return [n, num(r.n), num(r.mean), num(r.sd), num(r.median)]; })} />
          {apart.length > 0 && !two && sure && (
            <><h2>{TEXT.pairs[lang]}</h2><Grid head={['', label('diff'), 'p']} rows={apart.map((r) => [`${names[r.first!]} – ${names[r.second!]}`, num(r.diff), <span key="p">{r.adjusted! < 1 - level && <DoneIcon size={16} />} {pOnly(r.adjusted!)}</span>])} /><p class="note">{TEXT.pairsNote[lang]}</p></>
          )}
        </>
      );
      break;
    }
    case 'twoway': {
      const [yName, a, b] = names as [string, string, string], t = asked.table!, [ea, eb, both, rest_] = main!.rows! as [Row, Row, Row, Row], limit = 1 - level + 1e-12, cells = main!.rows!.slice(4);
      const [one, two] = ea.p! < limit || eb.p! >= limit ? [[a, ea], [b, eb]] as const : [[b, eb], [a, ea]] as const;
      finding = both.p! < limit ? say(FINDINGS.depends, lang, { y: yName, a, b, p: pText(both.p!) })
        : say(one[1].p! < limit ? (two[1].p! < limit ? FINDINGS.bothDiffer : FINDINGS.oneDiffers) : FINDINGS.neither, lang, { y: yName, a: one[0], b: two[0], p: pText(one[1].p!), q: pText(two[1].p!) });
      const line = (name: string, r: Row) => `${name} F(${num(r.df)}, ${num(rest_.df)}) = ${num(r.f)}, p ${pText(r.p!)}, partial η² = ${num(r.eta)}`;
      report = `Two-way ANOVA (type III): ${line(a, ea)}; ${line(b, eb)}; ${line(`${a} × ${b}`, both)}.`;
      numbers = facts('n', 'r2');
      picture = t.columns.length < 7 && <Lines title={say(TEXT.effect, lang, { y: yName })} name={a} across={t.rows} series={t.columns.map((name, j) => ({ name, values: t.rows.map((_, i) => cells[i * t.columns.length + j]!.mean!) }))} />;
      more = (
        <>
          <Grid head={['', 'F', 'p', 'η²', 'SS', 'df']} rows={[...([[a, ea], [b, eb], [`${a} × ${b}`, both]] as const).map(([name, r]) => [name, num(r.f), pOnly(r.p!), num(r.eta), num(r.ss), num(r.df)]), [TEXT.left[lang], '', '', '', num(rest_.ss), num(rest_.df)]]} />
          <Grid head={[`${HEADS.mean[lang]} (n)`, ...t.columns]} rows={t.rows.map((r, i) => [r, ...t.columns.map((_, j) => { const c = cells[i * t.columns.length + j]!; return `${num(c.mean)} (${num(c.n)})`; })])} />
        </>
      );
      break;
    }
    case 'repeated': {
      const ranked = asked.ranked, p = ranked ? v.chiP! : v.p!, yes = p < 1 - level + 1e-12, apart = main!.rows!.slice(names.length), adjusted = ranked ? 'rankAdjusted' : 'adjusted';
      finding = say(yes ? FINDINGS.timesDiffer : FINDINGS.timesSame, lang, { p: pText(p) });
      report = ranked ? `Friedman test: χ²(${num(v.df1)}, n = ${num(v.n)}) = ${num(v.chi2)}, p ${pText(p)}, Kendall's W = ${num(v.kendall)}.` : `Repeated-measures ANOVA (Greenhouse-Geisser, ε = ${num(v.epsilon)}): F(${num(v.df1! * v.epsilon!)}, ${num(v.df2! * v.epsilon!)}) = ${num(v.f)}, p ${pText(p)}, partial η² = ${num(v.eta)}.`;
      numbers = ranked ? [[label('friedman'), num(v.chi2)], ['p', pOnly(p)], ...facts('kendall', 'n')] : facts('f', 'p', 'epsilon', 'eta', 'n');
      picture = groupsChart('');
      more = (
        <>
          <Grid head={['', HEADS.mean[lang], HEADS.sd[lang], HEADS.median[lang]]} rows={names.map((n, i) => { const r = main!.rows![i]!; return [n, num(r.mean), num(r.sd), num(r.median)]; })} />
          {yes && <><h2>{TEXT.pairs[lang]}</h2><Grid head={['', label('diff'), 'p']} rows={apart.map((r) => [`${names[r.first!]} – ${names[r.second!]}`, num(r.diff), <span key="p">{r[adjusted]! < 1 - level && <DoneIcon size={16} />} {pOnly(r[adjusted]!)}</span>])} /><p class="note">{TEXT.pairsNote[lang]}</p></>}
        </>
      );
      break;
    }
    case 'yesno': {
      const [yName, ...xNames] = names as [string, ...string[]], yes = asked.yes!, rows = main!.rows!, one = xNames.length === 1, right = num(Number((v.right! * 100).toPrecision(3)));
      finding = !sure ? say(FINDINGS.noTell, lang, { yes, y: yName, p: pText(v.p!) }) : one ? say(FINDINGS.odds, lang, { x: xNames[0]!, yes, y: yName, r: num(rows[1]!.or), p: pText(v.p!) }) : say(FINDINGS.tells, lang, { yes, y: yName, p: pText(v.p!), right });
      report = `Logistic regression for ${yName} = ${yes}: χ²(${num(v.df)}, n = ${num(v.n)}) = ${num(v.chi2)}, p ${pText(v.p!)}, Nagelkerke R² = ${num(v.nagelkerke)}. ${rows.slice(1).map((r, i) => `${xNames[i]}: OR = ${num(r.or)}, ${ci(r.low, r.high)}, p ${pText(r.p!)}`).join('; ')}.`;
      numbers = [...facts('chi2', 'p', 'nagelkerke'), [label('right'), `${right}%`], [`“${yes}”`, `${num(v.yes)} / ${num(v.n)}`]];
      more = <Grid head={['', lang === 'ne' ? 'गुणा (OR)' : 'Odds ratio', `${percent}%`, 'p', 'b', HEADS.se[lang]]} rows={rows.map((r, i) => [i ? xNames[i - 1]! : TEXT.constant[lang], i ? num(r.or) : '', i ? range(r.low, r.high) : '', pOnly(r.p!), num(r.b), num(r.se)])} />;
      break;
    }
    case 'relation': {
      const [yName, ...xNames] = names as [string, ...string[]], rows = main!.rows!, one = xNames.length === 1, c = rest[0]?.values, r2 = num(Number((v.r2! * 100).toPrecision(3)));
      const slope = rows[1]!.b!, sign = (b: number) => (b < 0 ? ' − ' : ' + ');
      finding = one ? say(sure ? FINDINGS.related : FINDINGS.unrelated, lang, { x: xNames[0]!, y: yName, way: (slope >= 0 ? WAY.up : WAY.down)[lang], b: num(Math.abs(slope)), r2, p: pText(v.p!) }) : say(sure ? FINDINGS.model : FINDINGS.noModel, lang, { y: yName, r2, p: pText(v.p!) });
      const line = `${yName} = ${num(rows[0]!.b)}${rows.slice(1).map((r, i) => `${sign(r.b!)}${num(Math.abs(r.b!))} × ${xNames[i]}`).join('')}`;
      report = `${line}. R² = ${num(v.r2)}, F(${num(v.df1)}, ${num(v.df)}) = ${num(v.f)}, p ${pText(v.p!)}, n = ${num(v.n)}.${c ? ` Pearson r = ${num(c.r)}, p ${pText(c.p!)}.` : ''}`;
      numbers = [[TEXT.line[lang], line], ...(c ? [[label('r'), num(c.r)], ...(c.low === undefined ? [] : [[label('rangeR'), range(c.low, c.high)]]), [label('rho'), `${num(c.rho)} (p ${pText(c.rhoP!)})`]] as [string, string][] : []), ...facts('r2', 'adjusted', 'f', 'p', 'see', 'n')];
      if (one) picture = <Scatter x={asked.lists[1]!} y={asked.lists[0]!} names={[xNames[0]!, yName]} line={[rows[0]!.b!, slope]} title={say(TEXT.by, lang, { y: yName, x: xNames[0]! })} />;
      const vif = rows[1]!.vif !== undefined;
      more = <Grid head={['', 'b', HEADS.se[lang], 't', 'p', `${percent}%`, ...(vif ? ['β', 'VIF'] : [])]} rows={rows.map((r, i) => [i ? xNames[i - 1]! : TEXT.constant[lang], num(r.b), num(r.se), num(r.t), pOnly(r.p!), range(r.low, r.high), ...(vif ? [i ? num(r.beta) : '', i ? num(r.vif) : ''] : [])])} />;
      break;
    }
    case 'counts': {
      const t = asked.table!, two = names.length === 2, p = v.fisher !== undefined && !main!.checks![0]!.ok ? v.fisher : v.p!, yes = p < 0.05;
      finding = say(two ? (yes ? FINDINGS.linked : FINDINGS.notLinked) : yes ? FINDINGS.uneven : FINDINGS.even, lang, { a: names[0]!, b: names[1] ?? '', p: pText(p) });
      report = `Chi-square test: χ²(${num(v.df)}, N = ${num(v.n)}) = ${num(v.chi2)}, p ${pText(v.p!)}${two ? `, Cramér's V = ${num(v.v)}` : ''}.${v.fisher === undefined ? '' : ` Fisher's exact p ${pText(v.fisher)}.`}`;
      numbers = facts('chi2', 'df', 'p', 'fisher', 'v', 'n');
      more = (
        <><h2>{TEXT.expected[lang]}</h2><Grid head={['', ...(two ? t.columns : [names[0]!])]} rows={t.rows.map((r, i) => [r, ...t.counts[i]!.map((n, j) => `${num(n)} (${num(Number((two ? main!.rows![i]![`c${j}`]! : main!.rows![i]!.expected!).toFixed(1)))})`)])} /></>
      );
      break;
    }
    case 'survey': {
      const alpha = answers[1]?.ok ? answers[1].values.alpha : undefined, order = main!.rows!.map((r, i): Record<string, number> & { i: number } => ({ ...r, i })).sort((a, b) => a.rank! - b.rank!), best = order[0]!, items = answers[1]?.ok ? answers[1].rows! : [];
      finding = alpha === undefined ? say(FINDINGS.surveyOne, lang, { a: names[best.i]!, r: best.rii!.toFixed(3) }) : say(FINDINGS.survey, lang, { a: names[best.i]!, r: best.rii!.toFixed(3), alpha: num(alpha), how: ALPHA.find(([least]) => alpha >= least)![1][lang] });
      report = `${alpha === undefined ? '' : `Cronbach's α = ${num(alpha)} (${names.length} items, n = ${num(answers[1]!.ok ? answers[1]!.values.n : 0)}). `}RII: ${order.map((r) => `${r.rank}. ${names[r.i]} (${r.rii!.toFixed(3)})`).join('; ')}.`;
      picture = <Bars title="RII" top={1} rows={order.map((r) => ({ name: names[r.i]!, value: r.rii! }))} />;
      const without = items.some((r) => r.without !== undefined);
      more = <Grid head={['', '#', 'RII', HEADS.mean[lang], HEADS.sd[lang], ...(without ? [lang === 'ne' ? 'हटाए α' : 'α without it'] : [])]} rows={order.map((r) => [names[r.i]!, num(r.rank), r.rii!.toFixed(3), num(r.mean), num(r.sd), ...(without ? [num(items[r.i]?.without)] : [])])} />;
      break;
    }
    case 'chance': {
      const find = asked.find!, { dist } = find, step = dist === 'binomial' || dist === 'poisson', [a, b] = [toNumber(find.at) ?? 0, toNumber(find.to) ?? 0], params = asked.lists[0]!;
      const p = find.find === 'inverse' ? v.value! : find.find === 'above' ? v.atLeast ?? v.above! : find.find === 'between' ? Math.max(0, rest[0]!.values.below! - v.below! + (v.exactly ?? 0)) : v.below!;
      finding = p < 1e-4 && p > 0 ? minus(p.toExponential(3)) : find.find === 'inverse' ? num(p) : String(Number((Math.round(exact(p) * 1e6) / 1e6).toFixed(6)));
      report = `${DISTS[dist].name.en} (${params.join(', ')}): ${find.find === 'inverse' ? 'value' : `P(${find.find === 'between' ? `${a} ≤ X ≤ ${b}` : `X ${find.find === 'above' ? '≥' : '≤'} ${a}`})`} = ${finding}`;
      if (step && find.find !== 'inverse' && find.find !== 'between') numbers = [[lang === 'ne' ? `ठ्याक्कै ${num(a)}` : `Exactly ${num(a)}`, num(v.exactly)]];
      picture = <Shape dist={dist} params={params} from={find.find === 'above' || find.find === 'between' ? a : -Infinity} to={find.find === 'inverse' ? v.value! : find.find === 'above' ? Infinity : find.find === 'between' ? b : a} title={DISTS[dist].name[lang]} />;
      break;
    }
    case 'sample': {
      finding = say(FINDINGS.sample, lang, { n: num(v.needed) });
      const run = asked.run[0] as Extract<StatsTask, { op: 'sample-size' }>;
      report = `Cochran's formula${run.population ? ' with finite population correction' : ''}: n = ${num(v.needed)} (${percent}% confidence, ±${num(run.margin * 100)}%, p = ${num(run.share)}${run.population ? `, N = ${num(run.population)}` : ''}).`;
      numbers = facts('z', ...(run.population ? ['many', 'yamane'] : []));
    }
  }

  return (
    <>
      <output class={asked.task === 'chance' ? 'answer' : 'finding'}>{finding}</output>
      {picture}
      {numbers.length > 0 && <dl class="facts">{numbers.map(([k, value]) => <div key={k}><dt>{k}</dt><dd>{value}</dd></div>)}</dl>}
      {more}
      {!!main!.checks?.length && (
        <>
          <h2>{TEXT.checks[lang]}</h2>
          <ul class="checks">
            {main!.checks.map((k, i) => <li key={i}>{k.ok ? <DoneIcon /> : <WarningIcon />}<span>{say(CHECKS[k.about]![k.ok ? 'good' : 'bad'], lang, { c: names[k.of ?? 0] ?? '' })}{k.p !== undefined && <small> (p{'\u00a0'}{pText(k.p)})</small>}</span></li>)}
          </ul>
        </>
      )}
      <dl class="facts"><div><dt>{TEXT.engine[lang]}</dt><dd>{engine}</dd></div></dl>
      <div class="actions"><button type="button" onClick={() => copy(report)}>{copied ? <DoneIcon /> : <CopyIcon />}{(copied ? TEXT.copied : TEXT.copy)[lang]}</button></div>
    </>
  );
}

/** The curve is only a picture here; the numbers come from the engine. */
function Shape({ dist, params, from, to, title }: { dist: Distribution; params: number[]; from: number; to: number; title: string }) {
  const [a = 0, b = 1] = params, whole = dist === 'binomial' || dist === 'poisson';
  const middle = dist === 'binomial' ? a * b : dist === 'poisson' ? a : dist === 'chi2' ? a : dist === 'normal' ? a : dist === 'f' ? 1 : 0;
  const wide = dist === 'binomial' ? Math.sqrt(a * b * (1 - b)) : dist === 'poisson' ? Math.sqrt(a) : dist === 'chi2' ? Math.sqrt(2 * a) : dist === 'normal' ? b : 1;
  let lo = dist === 't' ? -5 : middle - 4 * wide, hi = dist === 't' ? 5 : dist === 'f' ? 5 : middle + 4.5 * wide;
  if (!['normal', 't'].includes(dist)) lo = Math.max(0, lo);
  if (dist === 'binomial') hi = Math.min(a, hi);
  // Heights up to a shared factor, built step by step so that nothing overflows.
  const log = (x: number) => ({ normal: () => -0.5 * ((x - a) / b) ** 2, t: () => -((a + 1) / 2) * Math.log1p((x * x) / a), chi2: () => (a / 2 - 1) * Math.log(x) - x / 2, f: () => (a / 2 - 1) * Math.log(x) - ((a + b) / 2) * Math.log1p((a * x) / b), binomial: () => 0, poisson: () => 0 })[dist]();
  let points: [number, number][];
  if (whole) {
    lo = Math.floor(lo); hi = Math.max(lo + 1, Math.ceil(hi));
    const skip = Math.max(1, Math.ceil((hi - lo) / 60));
    let l = 0;
    const all: [number, number][] = [];
    for (let k = lo; k <= hi; k++) {
      if (k > lo) l += dist === 'binomial' ? Math.log(((a - k + 1) * b) / (k * (1 - b))) : Math.log(a / k);
      if ((k - lo) % skip === 0) all.push([k, l]);
    }
    const best = Math.max(...all.map((p) => p[1]));
    points = all.map(([k, v]) => [k, Math.exp(v - best)]);
  } else {
    const xs = Array.from({ length: 241 }, (_, i) => lo + ((hi - lo) * i) / 240).filter((x) => Number.isFinite(log(x)));
    const cap = (x: number) => Math.min(log(x), dist === 'chi2' && a < 2 ? log(hi / 60) : dist === 'f' && a < 2 ? log(0.05) : Infinity), best = Math.max(...xs.map(cap));
    points = xs.map((x) => [x, Math.exp(cap(x) - best)]);
  }
  return points.length > 1 ? <Curve points={points} from={from} to={to} whole={whole} title={title} /> : null;
}
