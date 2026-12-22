import type { GameRules } from '@badda/core';

export type Side = 'first' | 'second';
/** Nine points, row by row: 1 and 2 are the pieces of the first and second player. */
export interface State { board: string; turn: Side; placed: number }
export interface Move { from?: number; to: number }

/** Every straight line of three on the board. */
export const ROWS = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]] as const;
export const LINES = ROWS.map(([a, , c]): [number, number] => [a, c]);
const POINTS = [0, 1, 2, 3, 4, 5, 6, 7, 8], MIDDLE = 4;
const BESIDE = POINTS.map((p) => [...new Set(ROWS.flatMap(([a, b, c]) => (p === a || p === c ? [b] : p === b ? [a, c] : [])))]);
export const START: State = { board: '.........', turn: 'first', placed: 0 };

const mark = (side: Side) => (side === 'first' ? '1' : '2');
export const other = (side: Side): Side => (side === 'first' ? 'second' : 'first');

export function moves({ board, turn, placed }: State): Move[] {
  // With the middle open on the very first move, whoever starts can always win. Closed, best play is a draw.
  if (placed < 6) return POINTS.filter((p) => board[p] === '.' && (placed > 0 || p !== MIDDLE)).map((to) => ({ to }));
  return POINTS.filter((p) => board[p] === mark(turn)).flatMap((from) => BESIDE[from]!.filter((to) => board[to] === '.').map((to) => ({ from, to })));
}
export function play({ board, turn, placed }: State, { from, to }: Move): State {
  const next = [...board];
  next[to] = mark(turn);
  if (from !== undefined) next[from] = '.';
  return { board: next.join(''), turn: other(turn), placed: placed + Number(from === undefined) };
}
export const row = (board: string) => ROWS.find(([a, b, c]) => board[a] !== '.' && board[a] === board[b] && board[b] === board[c]);
export function winner({ board }: State): Side | null {
  const line = row(board);
  return line ? (board[line[0]] === '1' ? 'first' : 'second') : null;
}
const score = (s: State) => {
  const won = winner(s);
  if (won) return won === s.turn ? 1000 : -1000;
  return s.board[MIDDLE] === mark(s.turn) ? 3 : s.board[MIDDLE] === '.' ? 0 : -3;
};
export const rules: GameRules<State, Move> = { moves, play, score, over: (s) => winner(s) !== null };
