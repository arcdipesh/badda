import type { HiddenRules } from '@badda/core';

/** 0 to 51: spades, hearts, diamonds, clubs, each from 2 up to the ace. */
export type Card = number;
export const suitOf = (c: Card) => Math.floor(c / 13);
export const rankOf = (c: Card) => c % 13;
export const DEALS = 5, MOST = 8;

export interface State {
  /** Four hands. In what a player may know, the other three are empty. */
  hands: Card[][];
  /** How many tricks each player said they would take. */
  calls: (number | null)[];
  won: number[];
  table: { who: number; card: Card }[];
  turn: number;
  /** Cards already played. */
  gone: Card[];
  /** The highest rank each player can still hold in each suit, as far as the table has seen. -1 is none. */
  limit: number[][];
  /** House rule: beat the best card when following suit, if you can. */
  strict: boolean;
  last?: { cards: { who: number; card: Card }[]; winner: number };
}
/** A call from 1 to 8 while calling, a card after that. */
export type Move = number;

export const next = (who: number) => (who + 1) % 4;
export const calling = (s: State) => s.calls.includes(null);
export const over = (s: State) => s.won[0]! + s.won[1]! + s.won[2]! + s.won[3]! === 13;
/** Spades beat everything; otherwise only the suit that was led counts. */
const beats = (a: Card, b: Card) => (suitOf(a) === suitOf(b) ? a > b : suitOf(a) === 0);
export const best = (table: State['table']) => table.reduce((a, b) => (beats(b.card, a.card) ? b : a));

export function shuffled(roll: () => number): Card[] {
  const cards = Array.from({ length: 52 }, (_, i) => i);
  for (let i = 51; i > 0; i--) { const j = Math.floor(roll() * (i + 1)); [cards[i], cards[j]] = [cards[j]!, cards[i]!]; }
  return cards;
}
/** The player after the dealer calls and leads first. A hand without a spade is dealt again. */
export function deal(dealer: number, strict: boolean, roll: () => number): State {
  let hands: Card[][];
  do {
    const cards = shuffled(roll);
    hands = [0, 1, 2, 3].map((p) => cards.slice(p * 13, p * 13 + 13).sort((a, b) => a - b));
  } while (hands.some((h) => !h.some((c) => suitOf(c) === 0)));
  return { hands, calls: [null, null, null, null], won: [0, 0, 0, 0], table: [], turn: next(dealer), gone: [], limit: hands.map(() => [12, 12, 12, 12]), strict };
}

const CALLS = Array.from({ length: MOST }, (_, i) => i + 1);
export function moves(s: State): Move[] {
  if (calling(s)) return CALLS;
  const hand = s.hands[s.turn]!;
  if (!s.table.length) return hand;
  const led = suitOf(s.table[0]!.card), top = best(s.table).card, same = hand.filter((c) => suitOf(c) === led);
  if (same.length) {
    const higher = s.strict && suitOf(top) === led ? same.filter((c) => c > top) : [];
    return higher.length ? higher : same;
  }
  const trumps = hand.filter((c) => suitOf(c) === 0 && beats(c, top));
  return trumps.length ? trumps : hand;
}

/** What a card says about the hand it came from. */
function learn(s: State, card: Card): number[] {
  const known = [...s.limit[s.turn]!];
  if (!s.table.length) return known;
  const led = suitOf(s.table[0]!.card), top = best(s.table).card, suit = suitOf(card);
  const under = (k: number, rank: number) => (known[k] = Math.min(known[k]!, rank));
  if (suit !== led) {
    known[led] = -1;
    if (!beats(card, top)) under(0, suitOf(top) === 0 ? rankOf(top) - 1 : -1);
  } else if (s.strict && suitOf(top) === led && card < top) under(led, rankOf(top) - 1);
  return known;
}

export function play(s: State, move: Move): State {
  if (calling(s)) return { ...s, calls: s.calls.map((c, i) => (i === s.turn ? move : c)), turn: next(s.turn) };
  const who = s.turn, table = [...s.table, { who, card: move }];
  const after: State = {
    ...s, table, turn: next(who), gone: [...s.gone, move],
    hands: s.hands.map((h, i) => (i === who ? h.filter((c) => c !== move) : h)),
    limit: s.limit.map((l, i) => (i === who ? learn(s, move) : l)),
  };
  if (table.length < 4) return after;
  const winner = best(table).who;
  return { ...after, table: [], turn: winner, last: { cards: table, winner }, won: s.won.map((w, i) => w + Number(i === winner)) };
}

/** In tenths, so that sums stay exact: the call, and 0.1 for each extra trick. A missed call is taken away. */
export const points = (call: number, won: number) => (won < call ? -call * 10 : call * 10 + won - call);

/** Only what this player may know: their own hand, and what has been played. */
export const seenBy = (s: State, me: number): State => ({ ...s, hands: s.hands.map((h, i) => (i === me ? h : [])) });

/** Deals the unseen cards to the others in a way that fits everything they have shown. */
export function guess(s: State, roll: () => number): State {
  const me = s.turn, mine = s.hands[me]!, seen = new Set([...mine, ...s.gone]);
  const cards = shuffled(roll).filter((c) => !seen.has(c)), round = Math.floor(s.gone.length / 4);
  const fits = (p: number, c: Card) => rankOf(c) <= s.limit[p]![suitOf(c)]!;
  const others = [0, 1, 2, 3].filter((p) => p !== me), room = (p: number) => 13 - round - Number(s.table.some((t) => t.who === p));
  // The cards that fewest players can hold go first.
  const choices = new Map(cards.map((c) => [c, others.filter((p) => fits(p, c)).length]));
  cards.sort((a, b) => choices.get(a)! - choices.get(b)!);
  let hands: Card[][] = [];
  for (let attempt = 0; attempt < 30; attempt++) {
    hands = s.hands.map((h, i) => (i === me ? h : []));
    // The last attempts let a card go anywhere, so that a guess always comes out.
    const ok = cards.every((c) => {
      const can = others.filter((p) => hands[p]!.length < room(p) && (attempt > 27 || fits(p, c)));
      if (!can.length) return false;
      const space = can.reduce((n, p) => n + room(p) - hands[p]!.length, 0);
      let at = roll() * space;
      const to = can.find((p) => (at -= room(p) - hands[p]!.length) < 0) ?? can.at(-1)!;
      hands[to] = [...hands[to]!, c];
      return true;
    });
    if (ok) break;
  }
  return { ...s, hands };
}

/** Tricks a hand is likely to take. */
export function worth(hand: Card[]): number {
  const suits = [0, 1, 2, 3].map((k) => hand.filter((c) => suitOf(c) === k).map(rankOf)), trumps = suits[0]!;
  let sum = trumps.reduce((n, r) => n + (r === 12 ? 1 : r === 11 ? 0.9 : r === 10 ? 0.7 : r === 9 ? 0.45 : 0.15), 0) + Math.max(0, trumps.length - 3) * 0.55;
  for (const suit of suits.slice(1)) {
    const has = (r: number) => suit.includes(r), n = suit.length;
    if (has(12)) sum += n > 5 ? 0.7 : 0.9;
    if (has(11)) sum += n === 1 ? 0.3 : n > 5 ? 0.45 : 0.65;
    if (has(10) && n > 2 && n < 6) sum += 0.25;
    if (n < 2) sum += Math.min(2 - n, trumps.length) * 0.4;
  }
  return sum;
}

/** A sensible card without much thought. It uses only its own hand and what has been played. */
export function quick(s: State, roll: () => number): Move {
  const hand = s.hands[s.turn]!;
  if (calling(s)) return Math.min(MOST, Math.max(1, Math.round(worth(hand) - 0.15 + (roll() - 0.5) * 0.4)));
  const can = moves(s);
  if (can.length === 1) return can[0]!;
  const out = new Set([...s.gone, ...hand]);
  /** Nobody else can hold a higher one. */
  const boss = (c: Card) => { for (let h = c + 1; suitOf(h) === suitOf(c); h++) if (!out.has(h)) return false; return true; };
  const low = (cards: Card[]) => cards.reduce((a, b) => (rankOf(b) + (suitOf(b) === 0 ? 20 : 0) < rankOf(a) + (suitOf(a) === 0 ? 20 : 0) ? b : a));
  if (!s.table.length) {
    const sure = can.filter((c) => boss(c) && (suitOf(c) === 0 || s.gone.filter((g) => suitOf(g) === suitOf(c)).length < 7));
    if (sure.length) return sure[Math.floor(roll() * sure.length)]!;
    const plain = can.filter((c) => suitOf(c) !== 0);
    if (!plain.length) return low(can);
    // Shorten the shortest suit, to trump it later.
    const length = (c: Card) => plain.filter((o) => suitOf(o) === suitOf(c)).length;
    const short = Math.min(...plain.map(length));
    return low(plain.filter((c) => length(c) === short));
  }
  const top = best(s.table).card, winners = can.filter((c) => beats(c, top));
  if (!winners.length) return low(can);
  if (s.table.length === 3) return low(winners);
  const sure = winners.filter(boss);
  if (sure.length) return low(sure);
  // Without the house rule a middling card is better saved.
  return s.strict || suitOf(winners[0]!) === 0 ? low(winners) : low(can);
}

export const rules: HiddenRules<State, Move> = {
  moves, play, over, guess, quick, turn: (s) => s.turn,
  /** My own points count most; what the others make counts against me a little. */
  scores: (s) => { const p = s.calls.map((c, i) => points(c!, s.won[i]!)), all = p.reduce((a, b) => a + b); return p.map((v) => v - (all - v) / 6); },
};
