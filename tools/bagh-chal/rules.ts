import type { GameRules } from '@badda/core';

export type Side = 'goat' | 'tiger';
export interface State {
  /** 25 points, row by row. */
  board: string;
  turn: Side;
  /** Goats still to be placed. */
  hand: number;
  captured: number;
}
/** `from` is missing when a goat is placed; `over` is the goat a tiger jumps. */
export interface Move { from?: number; to: number; over?: number }

const POINTS = Array.from({ length: 25 }, (_, i) => i);
export const GOATS = 20;
/** Tigers win when they have taken this many. */
export const TIGERS_WIN = 5;
export const START: State = { board: 'T...T...............T...T', turn: 'goat', hand: GOATS, captured: 0 };

/** Lines on the board: straight ones everywhere, diagonals only through every other point. */
const STEPS: { near: number; far?: number }[][] = Array.from({ length: 25 }, (_, at) => {
  const row = Math.floor(at / 5), col = at % 5;
  const inside = (r: number, c: number) => (r >= 0 && r < 5 && c >= 0 && c < 5 ? r * 5 + c : undefined);
  const ways = [[0, 1], [1, 0], [0, -1], [-1, 0], ...((row + col) % 2 ? [] : [[1, 1], [1, -1], [-1, 1], [-1, -1]])];
  return ways.flatMap(([dr, dc]) => {
    const near = inside(row + dr!, col + dc!);
    return near === undefined ? [] : [{ near, far: inside(row + 2 * dr!, col + 2 * dc!) }];
  });
});
export const LINES: [number, number][] = STEPS.flatMap((steps, at) => steps.filter((s) => s.near > at).map((s): [number, number] => [at, s.near]));

function pieceMoves(board: string, from: number): Move[] {
  const moves: Move[] = [];
  for (const { near, far } of STEPS[from]!) {
    if (board[near] === '.') moves.push({ from, to: near });
    else if (board[from] === 'T' && board[near] === 'G' && far !== undefined && board[far] === '.') moves.push({ from, to: far, over: near });
  }
  return moves;
}

export function moves({ board, turn, hand }: State): Move[] {
  const points = POINTS;
  if (turn === 'goat' && hand > 0) return points.filter((p) => board[p] === '.').map((to) => ({ to }));
  const piece = turn === 'goat' ? 'G' : 'T';
  const all = points.filter((p) => board[p] === piece).flatMap((p) => pieceMoves(board, p));
  // Captures first: it lets the search skip far more.
  return [...all.filter((m) => m.over !== undefined), ...all.filter((m) => m.over === undefined)];
}

export function play({ board, turn, hand, captured }: State, { from, to, over }: Move): State {
  const next = [...board];
  next[to] = turn === 'goat' ? 'G' : 'T';
  if (from !== undefined) next[from] = '.';
  if (over !== undefined) next[over] = '.';
  return {
    board: next.join(''), turn: turn === 'goat' ? 'tiger' : 'goat',
    hand: hand - (from === undefined ? 1 : 0), captured: captured + (over === undefined ? 0 : 1),
  };
}

export function winner(state: State): Side | null {
  if (state.captured >= TIGERS_WIN) return 'tiger';
  if (moves(state).length) return null;
  return state.turn === 'goat' ? 'tiger' : 'goat';
}

const WIN = 10_000;
function score(state: State): number {
  const won = winner(state);
  if (won) return won === state.turn ? WIN : -WIN;
  let forTigers = state.captured * 120;
  for (const at of POINTS) {
    if (state.board[at] !== 'T') continue;
    const options = pieceMoves(state.board, at);
    if (!options.length) forTigers -= 45;
    forTigers += options.length * 2 + options.filter((m) => m.over !== undefined).length * 14;
  }
  return state.turn === 'tiger' ? forTigers : -forTigers;
}

export const rules: GameRules<State, Move> = { moves, play, score, over: (state) => winner(state) !== null };
