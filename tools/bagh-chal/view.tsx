import { useSignal } from '@preact/signals';
import { useEffect, useRef } from 'preact/hooks';
import type { GameRules, Localized, ToolViewProps } from '@badda/core';
import { PlayIcon, UndoIcon } from '@badda/ui';
import { LINES, START, TIGERS_WIN, moves, play, rules, winner, type Move, type Side, type State } from './rules';

const TEXT = {
  side: { en: 'You play', ne: 'तिमी' },
  goat: { en: 'Goats', ne: 'बाख्रा' },
  tiger: { en: 'Tigers', ne: 'बाघ' },
  level: { en: 'Level', ne: 'स्तर' },
  easy: { en: 'Easy', ne: 'सजिलो' },
  middle: { en: 'Medium', ne: 'मध्यम' },
  hard: { en: 'Hard', ne: 'गाह्रो' },
  hand: { en: 'Goats left to place', ne: 'राख्न बाँकी बाख्रा' },
  taken: { en: 'Goats taken', ne: 'मारिएका बाख्रा' },
  undo: { en: 'Undo', ne: 'फिर्ता लेऊ' },
  again: { en: 'New game', ne: 'नयाँ खेल' },
  how: { en: 'How to play', ne: 'कसरी खेल्ने' },
  board: { en: 'Bagh-Chal board', ne: 'बाघचालको बोर्ड' },
  empty: { en: 'empty', ne: 'खाली' },
  row: { en: 'row {r}, column {c}', ne: 'लहर {r}, कोठा {c}' },
} satisfies Record<string, Localized>;
const HOW: Localized[] = [
  { en: 'Goats go first. Place all 20 goats one by one, then move them along the lines.', ne: 'बाख्राले पहिले चाल्छ। २० वटै बाख्रा एक-एक गरी राख, अनि रेखामा सार।' },
  { en: 'Tigers move along the lines, and take a goat by jumping over it to an empty point.', ne: 'बाघ रेखामा सर्छ, र बाख्रामाथि उफ्रेर पारि खाली ठाउँमा पुगे बाख्रा मार्छ।' },
  { en: 'Tigers win by taking 5 goats. Goats win when no tiger can move.', ne: '५ बाख्रा मारे बाघ जित्छ। कुनै बाघ हलचल गर्न नसके बाख्रा जित्छ।' },
  { en: 'If the same position comes up three times, it is a draw.', ne: 'एउटै अवस्था तीन पटक आयो भने बराबरी हुन्छ।' },
];
const LEVELS = { easy: { depth: 1, margin: 40 }, middle: { depth: 3, margin: 6 }, hard: { depth: 5, margin: 0 } };
type Level = keyof typeof LEVELS;

const x = (at: number) => 40 + (at % 5) * 80;
const y = (at: number) => 40 + Math.floor(at / 5) * 80;
const sameSpot = (a: State, b: State) => a.board === b.board && a.turn === b.turn && a.hand === b.hand;

export function View({ slots, ctx, lang, say }: ToolViewProps) {
  const mine = useSignal<Side>(slots.side === 'tiger' ? 'tiger' : 'goat');
  const level = useSignal<Level>('middle');
  const past = useSignal<State[]>([START]);
  const last = useSignal<Move | null>(null);
  const held = useSignal<number | null>(null);
  const job = useRef(new AbortController());

  const state = past.value.at(-1)!;
  const won = winner(state);
  const draw = !won && past.value.filter((s) => sameSpot(s, state)).length >= 3;
  const ended = !!won || draw;
  const myTurn = !ended && state.turn === mine.value;
  const options = myTurn ? moves(state) : [];
  const reach = held.value === null ? options.filter((m) => m.from === undefined) : options.filter((m) => m.from === held.value);

  const stop = () => {
    job.current.abort();
    job.current = new AbortController();
    held.value = null;
    last.value = null;
  };
  const restart = () => {
    stop();
    past.value = [START];
    say('game-start');
  };
  const go = (move: Move) => {
    const next = play(state, move);
    held.value = null;
    last.value = move;
    past.value = [...past.value, next];
    const result = winner(next);
    if (result) say(result === mine.value ? 'game-won' : 'game-lost');
    else if (past.value.filter((s) => sameSpot(s, next)).length >= 3) say('game-draw');
    else if (move.over !== undefined) say(state.turn === mine.value ? 'game-ouch' : 'game-took');
    else if (next.turn === mine.value) say('game-turn');
  };

  useEffect(() => {
    if (ended || myTurn) return;
    const { signal } = job.current;
    // A short pause, so the move can be seen.
    const wait = setTimeout(async () => {
      const { value } = await ctx.engines.run('game-ai', {
        rules: rules as GameRules<unknown, unknown>, state, ...LEVELS[level.value], seed: past.value.length,
      }, signal).catch(() => ({ value: null }));
      if (!signal.aborted && value) go(value as Move);
    }, 350);
    return () => clearTimeout(wait);
  }, [past.value, mine.value]);
  useEffect(() => {
    say('game-start');
    return () => job.current.abort();
  }, []);

  function tap(at: number) {
    const move = reach.find((m) => m.to === at);
    if (move) go(move);
    else held.value = held.value !== at && options.some((m) => m.from === at) ? at : null;
  }
  function undo() {
    stop();
    // Go back to the last time it was the player's turn.
    let at = past.value.length - 2;
    while (at > 0 && past.value[at]!.turn !== mine.value) at--;
    past.value = past.value.slice(0, Math.max(1, at + 1));
    say('game-turn');
  }

  const name = (at: number) => {
    const piece = state.board[at] === 'G' ? TEXT.goat : state.board[at] === 'T' ? TEXT.tiger : TEXT.empty;
    return `${TEXT.row[lang].replace('{r}', String(Math.floor(at / 5) + 1)).replace('{c}', String((at % 5) + 1))}: ${piece[lang]}`;
  };
  return (
    <>
      <div class="fields">
        <label class="field">
          <span>{TEXT.side[lang]}</span>
          <select value={mine.value} onChange={(e) => { mine.value = e.currentTarget.value as Side; restart(); }}>
            {(['goat', 'tiger'] as const).map((s) => <option key={s} value={s}>{TEXT[s][lang]}</option>)}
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
        {[...state.board].map((piece, at) => {
          const target = reach.some((m) => m.to === at);
          const movable = options.some((m) => m.from === at);
          const recent = last.value && (last.value.to === at || last.value.from === at);
          return (
            <g
              key={at} role="button" tabindex={target || movable ? 0 : -1} aria-label={name(at)} aria-disabled={!target && !movable}
              class={`point ${piece === 'T' ? 'tiger' : piece === 'G' ? 'goat' : 'empty'}${held.value === at ? ' held' : ''}${target ? ' target' : ''}${recent ? ' recent' : ''}`}
              onClick={() => tap(at)}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tap(at); } }}
            >
              <circle class="hit" cx={x(at)} cy={y(at)} r="38" />
              {piece === '.' ? <circle class="dot" cx={x(at)} cy={y(at)} r={target ? 9 : 4} /> : <circle class="piece" cx={x(at)} cy={y(at)} r={piece === 'T' ? 27 : 20} />}
              {piece === 'T' && <path class="stripes" d={`M${x(at) - 11} ${y(at) - 13}l4 26M${x(at)} ${y(at) - 17}v34M${x(at) + 11} ${y(at) - 13}l-4 26`} />}
            </g>
          );
        })}
      </svg>
      <dl class="facts">
        <div><dt>{TEXT.hand[lang]}</dt><dd>{state.hand}</dd></div>
        <div><dt>{TEXT.taken[lang]}</dt><dd>{state.captured} / {TIGERS_WIN}</dd></div>
      </dl>
      <div class="actions">
        <button class={ended ? 'main' : ''} onClick={restart}><PlayIcon />{TEXT.again[lang]}</button>
        <button disabled={past.value.length < (mine.value === 'goat' ? 2 : 3)} onClick={undo}><UndoIcon />{TEXT.undo[lang]}</button>
      </div>
      <h2>{TEXT.how[lang]}</h2>
      <ul>{HOW.map((line) => <li key={line.en}>{line[lang]}</li>)}</ul>
    </>
  );
}
