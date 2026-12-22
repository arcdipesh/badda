import { useSignal } from '@preact/signals';
import { useEffect, useRef } from 'preact/hooks';
import type { GameRules, Localized, ToolViewProps } from '@badda/core';
import { PlayIcon, UndoIcon } from '@badda/ui';
import { LINES, START, moves, play, row, rules, winner, type Move, type Side, type State } from './rules';

const TEXT = {
  side: { en: 'Who starts', ne: 'पहिले को' },
  first: { en: 'You', ne: 'तिमी' },
  second: { en: 'Badda', ne: 'Badda' },
  level: { en: 'Level', ne: 'स्तर' },
  easy: { en: 'Easy', ne: 'सजिलो' },
  middle: { en: 'Medium', ne: 'मध्यम' },
  hard: { en: 'Hard', ne: 'गाह्रो' },
  undo: { en: 'Undo', ne: 'फिर्ता लेऊ' },
  again: { en: 'New game', ne: 'नयाँ खेल' },
  how: { en: 'How to play', ne: 'कसरी खेल्ने' },
  board: { en: 'Tin Guti board', ne: 'तीन गोटीको बोर्ड' },
  empty: { en: 'empty', ne: 'खाली' },
  yours: { en: 'your piece', ne: 'तिम्रो गोटी' },
  theirs: { en: "Badda's piece", ne: 'Badda को गोटी' },
  row: { en: 'row {r}, column {c}', ne: 'लहर {r}, कोठा {c}' },
  place: { en: 'Put a piece on an empty point.', ne: 'खाली ठाउँमा गोटी राख।' },
  move: { en: 'Tap your piece, then the point beside it.', ne: 'आफ्नो गोटी छोऊ, अनि छेउको खाली ठाउँ।' },
} satisfies Record<string, Localized>;
const HOW: Localized[] = [
  { en: 'Each side has three pieces. Take turns placing them on empty points.', ne: 'दुवैका तीन-तीन गोटी हुन्छन्। पालैपालो खाली ठाउँमा राख।' },
  { en: 'When all six are down, move one piece along a line to the next empty point.', ne: 'छ वटै राखेपछि एउटा गोटी रेखामा अर्को खाली ठाउँमा सार।' },
  { en: 'Three in a straight line wins, also corner to corner.', ne: 'सीधा रेखामा तीन गोटी मिले जितियो, कुनादेखि कुनासम्म पनि।' },
  { en: 'The very first piece may not go in the middle. If it could, whoever starts could always win.', ne: 'सबैभन्दा पहिलो गोटी बीचमा राख्न पाइँदैन। पाए त सुरु गर्नेले सधैँ जित्न सक्छ।' },
  { en: 'If the same position comes up three times, it is a draw. Rules differ from place to place.', ne: 'एउटै अवस्था तीन पटक आयो भने बराबरी हुन्छ। ठाउँअनुसार नियम फरक हुन्छ।' },
];
const LEVELS = { easy: { depth: 1, margin: 6 }, middle: { depth: 4, margin: 3 }, hard: { depth: 9, margin: 0 } };
type Level = keyof typeof LEVELS;

const x = (at: number) => 60 + (at % 3) * 140;
const y = (at: number) => 60 + Math.floor(at / 3) * 140;
const same = (a: State, b: State) => a.board === b.board && a.turn === b.turn;

export function View({ ctx, lang, say }: ToolViewProps) {
  const mine = useSignal<Side>('first');
  const level = useSignal<Level>('middle');
  const past = useSignal<State[]>([START]);
  const last = useSignal<Move | null>(null);
  const held = useSignal<number | null>(null);
  const job = useRef(new AbortController());

  const state = past.value.at(-1)!, won = winner(state);
  const draw = !won && state.placed === 6 && past.value.filter((s) => same(s, state)).length >= 3, ended = !!won || draw;
  const myTurn = !ended && state.turn === mine.value, options = myTurn ? moves(state) : [];
  const reach = options.filter((m) => m.from === (held.value ?? undefined));

  const stop = () => {
    job.current.abort();
    job.current = new AbortController();
    [held.value, last.value] = [null, null];
  };
  const restart = () => { stop(); past.value = [START]; say('game-start'); };
  const go = (move: Move) => {
    const next = play(state, move), result = winner(next);
    [held.value, last.value, past.value] = [null, move, [...past.value, next]];
    if (result) say(result === mine.value ? 'game-won' : 'game-lost');
    else if (next.placed === 6 && past.value.filter((s) => same(s, next)).length >= 3) say('game-draw');
    else if (next.turn === mine.value) say('game-turn');
  };
  useEffect(() => {
    if (ended || myTurn) return;
    const { signal } = job.current;
    const wait = setTimeout(async () => {
      const { value } = await ctx.engines.run('game-ai', { rules: rules as GameRules<unknown, unknown>, state, ...LEVELS[level.value], seed: past.value.length * 7 + state.board.indexOf('1') }, signal).catch(() => ({ value: null }));
      if (!signal.aborted && value) go(value as Move);
    }, 350);
    return () => clearTimeout(wait);
  }, [past.value, mine.value]);
  useEffect(() => { say('game-start'); return () => job.current.abort(); }, []);

  function tap(at: number) {
    const move = reach.find((m) => m.to === at);
    if (move) go(move);
    else held.value = held.value !== at && options.some((m) => m.from === at) ? at : null;
  }
  function undo() {
    stop();
    let at = past.value.length - 2;
    while (at > 0 && past.value[at]!.turn !== mine.value) at--;
    past.value = past.value.slice(0, Math.max(1, at + 1));
    say('game-turn');
  }
  const ownerOf = (at: number) => (state.board[at] === '.' ? null : (state.board[at] === '1') === (mine.value === 'first') ? 'yours' : 'theirs');
  const line = row(state.board);
  return (
    <>
      <div class="fields">
        <label class="field">
          <span>{TEXT.side[lang]}</span>
          <select value={mine.value} onChange={(e) => { mine.value = e.currentTarget.value as Side; restart(); }}>
            {(['first', 'second'] as const).map((s) => <option key={s} value={s}>{TEXT[s][lang]}</option>)}
          </select>
        </label>
        <label class="field">
          <span>{TEXT.level[lang]}</span>
          <select value={level.value} onChange={(e) => { level.value = e.currentTarget.value as Level; restart(); }}>
            {(Object.keys(LEVELS) as Level[]).map((l) => <option key={l} value={l}>{TEXT[l][lang]}</option>)}
          </select>
        </label>
      </div>
      <svg class="board" viewBox="0 0 400 400" role="group" aria-label={TEXT.board[lang]}>
        {LINES.map(([a, b]) => <line key={`${a}-${b}`} x1={x(a)} y1={y(a)} x2={x(b)} y2={y(b)} />)}
        {line && <line class="winning" x1={x(line[0])} y1={y(line[0])} x2={x(line[2])} y2={y(line[2])} />}
        {[...state.board].map((_, at) => {
          const owner = ownerOf(at), target = reach.some((m) => m.to === at), movable = options.some((m) => m.from === at);
          const recent = last.value && (last.value.to === at || last.value.from === at);
          const spot = TEXT.row[lang].replace('{r}', String(Math.floor(at / 3) + 1)).replace('{c}', String((at % 3) + 1));
          return (
            <g
              key={at} role="button" tabindex={target || movable ? 0 : -1} aria-label={`${spot}: ${TEXT[owner ?? 'empty'][lang]}`} aria-disabled={!target && !movable}
              class={`point ${owner === 'yours' ? 'goat' : owner ? 'tiger' : 'empty'}${held.value === at ? ' held' : ''}${target ? ' target' : ''}${recent ? ' recent' : ''}`}
              onClick={() => tap(at)}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tap(at); } }}
            >
              <circle class="hit" cx={x(at)} cy={y(at)} r="54" />
              {owner ? <circle class="piece" cx={x(at)} cy={y(at)} r="30" /> : <circle class="dot" cx={x(at)} cy={y(at)} r={target ? 12 : 6} />}
            </g>
          );
        })}
      </svg>
      {myTurn && <p class="note">{(state.placed < 6 ? TEXT.place : TEXT.move)[lang]}</p>}
      <div class="actions">
        <button class={ended ? 'main' : ''} onClick={restart}><PlayIcon />{TEXT.again[lang]}</button>
        <button disabled={past.value.length < (mine.value === 'first' ? 2 : 3)} onClick={undo}><UndoIcon />{TEXT.undo[lang]}</button>
      </div>
      <h2>{TEXT.how[lang]}</h2>
      <ul>{HOW.map((l) => <li key={l.en}>{l[lang]}</li>)}</ul>
    </>
  );
}
