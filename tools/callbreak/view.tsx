import { useSignal } from '@preact/signals';
import { useEffect, useMemo, useRef } from 'preact/hooks';
import type { HiddenRules, Localized, ToolViewProps } from '@badda/core';
import { DoneIcon, PlayIcon } from '@badda/ui';
import { DEALS, MOST, calling, deal, moves, over, play, points, rankOf, rules, seenBy, suitOf, type Card, type Move, type State } from './rules';

const TEXT = {
  level: { en: 'Level', ne: 'स्तर' },
  easy: { en: 'Easy', ne: 'सजिलो' },
  middle: { en: 'Medium', ne: 'मध्यम' },
  hard: { en: 'Hard', ne: 'गाह्रो' },
  strict: { en: 'Must beat the best card if you can', ne: 'सके ठूलो पत्ती हाल्नैपर्ने' },
  you: { en: 'You', ne: 'तिमी' },
  call: { en: 'How many tricks will you take?', ne: 'कति हात उठाउँछौ?' },
  dealOf: { en: 'Deal {n} of {all}', ne: 'बाँडाइ {n} / {all}' },
  taken: { en: '{w} of {c}', ne: '{w} / {c}' },
  waiting: { en: 'not called', ne: 'भनेको छैन' },
  takes: { en: '{who} took the trick.', ne: '{who} ले हात उठायो।' },
  youTook: { en: 'You took the trick.', ne: 'यो हात तिम्रो।' },
  hand: { en: 'Your cards', ne: 'तिम्रा पत्ती' },
  table: { en: 'On the table', ne: 'टेबलमा' },
  next: { en: 'Next deal', ne: 'अर्को बाँडाइ' },
  again: { en: 'New game', ne: 'नयाँ खेल' },
  score: { en: 'Score', ne: 'अंक' },
  total: { en: 'Total', ne: 'जम्मा' },
  how: { en: 'How to play', ne: 'कसरी खेल्ने' },
} satisfies Record<string, Localized>;
const HOW: Localized[] = [
  { en: 'Everyone gets 13 cards and says how many tricks they will take. Spades beat every other suit.', ne: 'सबैले १३ पत्ती पाउँछन् र कति हात उठाउने भन्छन्। हुकुमले अरू सबै रङलाई जित्छ।' },
  { en: 'Follow the suit that was led. If you have none, play a spade that wins. If you cannot, play anything.', ne: 'जुन रङ चल्यो त्यही हाल। नभए जित्ने हुकुम हाल। त्यो पनि नभए जे हाले पनि हुन्छ।' },
  { en: 'Take what you called and you score it, with 0.1 for each extra trick. Take fewer and you lose what you called.', ne: 'भनेजति उठाए त्यति अंक, थप हातको ०.१। कम उठाए भनेजति अंक घट्छ।' },
  { en: 'The best total after five deals wins. House rules differ, so agree on them with friends first.', ne: 'पाँच बाँडाइपछि जसको जम्मा धेरै, उसैले जित्छ। घरअनुसार नियम फरक हुन्छ, साथीसँग पहिले मिलाऊ।' },
];
/** Badda's three players, named the way brothers are. */
const NAMES: Localized[] = [TEXT.you, { en: 'Maila', ne: 'माइला' }, { en: 'Saila', ne: 'साइला' }, { en: 'Kanchha', ne: 'कान्छा' }];
const LEVELS = { easy: 0, middle: 20, hard: 80 };
type Level = keyof typeof LEVELS;
const SUITS = [
  { sign: '♠', name: { en: 'spades', ne: 'हुकुम' } }, { sign: '♥', name: { en: 'hearts', ne: 'पान' } },
  { sign: '♦', name: { en: 'diamonds', ne: 'इँटा' } }, { sign: '♣', name: { en: 'clubs', ne: 'चिडी' } },
];
const RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
/** Black and red take turns, so that neighbouring suits are easy to tell apart. */
const ORDER = [0, 1, 3, 2];
const inHand = (cards: Card[]) => [...cards].sort((a, b) => ORDER.indexOf(suitOf(a)) - ORDER.indexOf(suitOf(b)) || b - a);
const score = (tenths: number) => `${tenths < 0 ? '−' : ''}${(Math.abs(tenths) / 10).toFixed(1)}`;
const fill = (text: string, values: Record<string, string | number>) => text.replace(/\{(\w+)\}/g, (all, k: string) => String(values[k] ?? all));

export function View({ ctx, lang, say }: ToolViewProps) {
  const level = useSignal<Level>('middle'), strict = useSignal(true);
  /** Points of each finished deal, in tenths. */
  const done = useSignal<number[][]>([]);
  const first = useRef(Math.floor(Math.random() * 4));
  const fresh = () => deal((first.current + done.value.length) % 4, strict.value, Math.random);
  const state = useSignal<State>(useMemo(fresh, []));
  const job = useRef(new AbortController());

  const s = state.value, ended = over(s), myTurn = !ended && s.turn === 0, open = myTurn && !calling(s) ? moves(s) : [];
  const finished = ended && done.value.length === DEALS, totals = NAMES.map((_, p) => done.value.reduce((n, d) => n + d[p]!, 0));

  function go(move: Move) {
    const after = play(state.value, move);
    state.value = after;
    if (over(after)) {
      const got = after.calls.map((c, i) => points(c!, after.won[i]!));
      done.value = [...done.value, got];
      if (done.value.length < DEALS) return say(got[0]! > 0 ? 'cards-made' : 'cards-missed');
      const sums = NAMES.map((_, p) => done.value.reduce((n, d) => n + d[p]!, 0)), top = Math.max(...sums);
      say(sums[0]! < top ? 'game-lost' : sums.filter((v) => v === top).length > 1 ? 'game-draw' : 'game-won');
    } else if (after.turn === 0) say(calling(after) ? 'cards-call' : 'game-turn');
  }
  function begin(again: boolean) {
    job.current.abort();
    job.current = new AbortController();
    if (again) { done.value = []; first.current = Math.floor(Math.random() * 4); }
    state.value = fresh();
    say(state.value.turn === 0 ? 'cards-call' : 'game-start');
  }
  useEffect(() => {
    if (ended || myTurn) return;
    const { signal } = job.current;
    // Time to see the trick before the next one starts.
    const wait = setTimeout(async () => {
      const seed = s.gone.reduce((n, c, i) => (n * 31 + c + i) % 1e9, s.turn + 7 * s.hands[s.turn]!.reduce((a, b) => a + b, 0));
      const { value } = await ctx.engines.run('card-ai', { rules: rules as HiddenRules<unknown, unknown>, state: seenBy(s, s.turn), tries: LEVELS[level.value], seed }, signal).catch(() => ({ value: null }));
      if (!signal.aborted && typeof value === 'number') go(value);
    }, calling(s) ? 350 : !s.table.length && s.last ? 1300 : 550);
    return () => clearTimeout(wait);
  }, [s]);
  useEffect(() => { say(s.turn === 0 ? 'cards-call' : 'game-start'); return () => job.current.abort(); }, []);

  const shown = s.table.length ? s.table : s.last?.cards ?? [], taker = s.table.length ? undefined : s.last?.winner;
  const called = (c: Card) => `${RANKS[rankOf(c)]} ${SUITS[suitOf(c)]!.name[lang]}`;
  const face = (c: Card) => <><b>{RANKS[rankOf(c)]}</b><i>{SUITS[suitOf(c)]!.sign}</i></>;
  const red = (c: Card) => ([1, 2].includes(suitOf(c)) ? ' red' : '');
  return (
    <>
      <div class="card-table">
        {/* You sit at the bottom, and play goes to the right. */}
        {[2, 3, 0, 1].map((p) => {
          const card = shown.find((t) => t.who === p)?.card;
          return (
            <div key={p} class={`seat seat${p}${s.turn === p && !ended ? ' now' : ''}`}>
              <p><b>{NAMES[p]![lang]}</b> <span>{s.calls[p] === null ? TEXT.waiting[lang] : fill(TEXT.taken[lang], { w: s.won[p]!, c: s.calls[p]! })}</span></p>
              {card === undefined ? <span class="card none" /> : <span class={`card${red(card)}${taker === p ? ' best' : ''}`} role="img" aria-label={called(card)}>{face(card)}</span>}
            </div>
          );
        })}
      </div>
      <p class="note trick" role="status">{taker === undefined ? '\u00a0' : taker === 0 ? TEXT.youTook[lang] : fill(TEXT.takes[lang], { who: NAMES[taker]![lang] })}</p>
      {myTurn && calling(s) && (
        <fieldset class="call">
          <legend>{TEXT.call[lang]}</legend>
          {Array.from({ length: MOST }, (_, i) => <button key={i} type="button" onClick={() => go(i + 1)}>{i + 1}</button>)}
        </fieldset>
      )}
      {!ended && (
        <div class={`hand${open.length ? ' choosing' : ''}`} role="group" aria-label={TEXT.hand[lang]}>
          {inHand(s.hands[0]!).map((c) => <button key={c} type="button" class={`card${red(c)}`} aria-label={called(c)} disabled={!open.includes(c)} onClick={() => go(c)}>{face(c)}</button>)}
        </div>
      )}
      {ended && <div class="actions"><button type="button" class="main" onClick={() => begin(finished)}><PlayIcon />{(finished ? TEXT.again : TEXT.next)[lang]}</button></div>}
      {done.value.length > 0 && (
        <>
          <h2>{TEXT.score[lang]}</h2>
          <div class="grid" tabIndex={0}>
            <table>
              <thead><tr><th scope="col" />{NAMES.map((n) => <th key={n.en} scope="col">{n[lang]}</th>)}</tr></thead>
              <tbody>
                {done.value.map((d, i) => <tr key={i}><th scope="row">{i + 1}</th>{d.map((v, p) => <td key={p}>{score(v)}</td>)}</tr>)}
                <tr><th scope="row">{TEXT.total[lang]}</th>{totals.map((v, p) => <td key={p}><b>{score(v)}</b>{finished && v === Math.max(...totals) && <DoneIcon size={16} />}</td>)}</tr>
              </tbody>
            </table>
          </div>
        </>
      )}
      <p class="note">{fill(TEXT.dealOf[lang], { n: Math.min(DEALS, done.value.length + Number(!ended)), all: DEALS })}</p>
      <div class="fields">
        <label class="field">
          <span>{TEXT.level[lang]}</span>
          <select value={level.value} onChange={(e) => (level.value = e.currentTarget.value as Level)}>
            {(Object.keys(LEVELS) as Level[]).map((l) => <option key={l} value={l}>{TEXT[l][lang]}</option>)}
          </select>
        </label>
        <label class="inline"><input type="checkbox" checked={strict.value} onChange={(e) => { strict.value = e.currentTarget.checked; begin(true); }} />{TEXT.strict[lang]}</label>
      </div>
      {!finished && <div class="actions"><button type="button" onClick={() => begin(true)}><PlayIcon />{TEXT.again[lang]}</button></div>}
      <h2>{TEXT.how[lang]}</h2>
      <ul>{HOW.map((l) => <li key={l.en}>{l[lang]}</li>)}</ul>
    </>
  );
}
