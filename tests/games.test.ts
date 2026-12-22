import { describe, expect, it } from 'vitest';
import type { GameRules, HiddenRules } from '@badda/core';
import { alphaBeta } from '../packages/engines/src/game-ai/alpha-beta';
import { dice, sampling } from '../packages/engines/src/card-ai/sampling';
import * as cards from '../tools/callbreak/rules';
import * as three from '../tools/tin-guti/rules';

const card = (name: string) => 'SHDC'.indexOf(name.at(-1)!) * 13 + ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'].indexOf(name.slice(0, -1));
const hand = (text: string) => text.split(' ').map(card);
const table = (lead: string, rest: string, strict = true): cards.State => ({
  hands: [hand(rest), [], [], []], calls: [3, 3, 3, 3], won: [0, 0, 0, 0], turn: 0, gone: hand(lead), limit: [0, 1, 2, 3].map(() => [12, 12, 12, 12]), strict,
  table: hand(lead).map((c, i, all) => ({ who: 4 - all.length + i, card: c })),
});
const can = (lead: string, rest: string, strict = true) => cards.moves(table(lead, rest, strict)).sort((a, b) => a - b);
const list = (text: string) => hand(text).sort((a, b) => a - b);

describe('Callbreak rules', () => {
  it('follows suit, and beats the best card when that is the house rule', () => {
    expect(can('9H', '2H KH 3S AD')).toEqual(list('KH'));
    expect(can('9H', '2H KH 3S AD', false)).toEqual(list('2H KH'));
    expect(can('AH', '2H KH 3S AD')).toEqual(list('2H KH'));
  });
  it('need not beat a suit that is already trumped', () => expect(can('9H 2S', '2H KH 3S AD')).toEqual(list('2H KH')));
  it('trumps when it cannot follow, and only with a spade that wins', () => {
    expect(can('9H', '3S 7S AD')).toEqual(list('3S 7S'));
    expect(can('9H 5S', '3S 7S AD')).toEqual(list('7S'));
    expect(can('9H 8S', '3S 7S AD')).toEqual(list('3S 7S AD'));
    expect(can('9H', '4C AD')).toEqual(list('4C AD'));
  });
  it('gives the trick to the highest spade, or else the suit that was led', () => {
    expect(cards.best(table('9H AD KH', '2C').table).card).toBe(card('KH'));
    expect(cards.best(table('9H 2S AH', '2C').table).card).toBe(card('2S'));
  });
  it('scores in tenths', () => expect([cards.points(3, 3), cards.points(3, 5), cards.points(3, 2), cards.points(8, 8)]).toEqual([30, 32, -30, 80]));

  it('plays 300 whole deals without breaking a rule, and every guess fits what was seen', () => {
    const wrong: string[] = [];
    for (let n = 0; n < 300; n++) {
      const roll = dice(n + 1);
      let s = cards.deal(n % 4, n % 2 === 0, roll);
      while (!cards.over(s)) {
        if (!cards.calling(s)) {
          // The truth must always stay possible, and so must every guess.
          const g = cards.guess(cards.seenBy(s, s.turn), roll), sorted = (h: number[][]) => h.flat().sort((a, b) => a - b).join();
          const possible = (h: number[], p: number) => p === s.turn || h.every((c) => cards.rankOf(c) <= s.limit[p]![cards.suitOf(c)]!);
          if (!s.hands.every(possible)) wrong.push(`deal ${n}: the truth was ruled out`);
          if (!g.hands.every(possible)) wrong.push(`deal ${n}: a guess does not fit`);
          if (sorted(g.hands) !== sorted(s.hands) || g.hands.some((h, p) => h.length !== s.hands[p]!.length)) wrong.push(`deal ${n}: cards lost`);
        }
        const all = cards.moves(s);
        s = cards.play(s, cards.calling(s) ? cards.quick(s, roll) : all[Math.floor(roll() * all.length)]!);
      }
      if (new Set(s.gone).size !== 52) wrong.push(`deal ${n}: not all cards were played`);
    }
    expect(wrong).toEqual([]);
  });
  it('cannot see the other hands: moving their cards around changes nothing', async () => {
    const engine = await sampling.load(), rules = cards.rules as HiddenRules<unknown, unknown>;
    for (let n = 1; n < 6; n++) {
      const s = cards.deal(3, true, dice(n)), swapped = { ...s, hands: [s.hands[0]!, s.hands[2]!, s.hands[3]!, s.hands[1]!] };
      const ask = (state: cards.State) => engine.run({ rules, state: cards.seenBy(state, 0), tries: 12, seed: 5 });
      expect(s.turn).toBe(0);
      expect(await ask(s)).toBe(await ask(swapped));
      expect(cards.seenBy(s, 0).hands.slice(1)).toEqual([[], [], []]);
    }
  });
});

describe('Tin Guti', () => {
  const rules = three.rules as GameRules<unknown, unknown>;
  it('keeps the middle closed for the first piece only', () => {
    expect(three.moves(three.START).map((m) => m.to)).not.toContain(4);
    expect(three.moves(three.play(three.START, { to: 0 })).map((m) => m.to)).toContain(4);
  });
  it('knows a line, and moves only along lines', () => {
    expect(three.winner({ board: '1.21..12.', turn: 'second', placed: 6 })).toBe('first');
    expect(three.winner({ board: '112.21.2.', turn: 'first', placed: 6 })).toBeNull();
    // From the middle of a side there is no way to another side's middle.
    expect(three.moves({ board: '.1.22211.', turn: 'first', placed: 6 }).filter((m) => m.from === 1).map((m) => m.to).sort()).toEqual([0, 2]);
  });
  it('is a draw with the middle closed, and a sure win for the starter with it open', () => {
    // Works back from every finished position.
    const solve = (openMiddle: boolean) => {
      const key = (s: three.State) => s.board + s.turn + s.placed, all = new Map<string, { next: string[]; value: number }>(), todo = [three.START];
      while (todo.length) {
        const s = todo.pop()!;
        if (all.has(key(s))) continue;
        const after = three.winner(s) ? [] : [...three.moves(s), ...(openMiddle && !s.placed ? [{ to: 4 }] : [])].map((m) => three.play(s, m));
        all.set(key(s), { next: after.map(key), value: three.winner(s) ? -1 : 0 });
        todo.push(...after);
      }
      for (let changed = true; changed;) {
        changed = false;
        for (const node of all.values()) {
          if (node.value || !node.next.length) continue;
          const values = node.next.map((k) => all.get(k)!.value), now = values.includes(-1) ? 1 : values.every((v) => v === 1) ? -1 : 0;
          if (now) { node.value = now; changed = true; }
        }
      }
      return all.get(key(three.START))!.value;
    };
    expect([solve(true), solve(false)]).toEqual([1, 0]);
  });
  it('takes a win and stops one', async () => {
    const engine = await alphaBeta.load();
    const pick = (board: string, turn: three.Side, placed: number) => engine.run({ rules, state: { board, turn, placed }, depth: 4, margin: 0, seed: 1 });
    expect(await pick('11..2.2..', 'first', 4)).toEqual({ to: 2 });
    expect(await pick('11..2....', 'second', 3)).toEqual({ to: 2 });
  });
});
