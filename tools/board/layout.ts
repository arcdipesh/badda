import { inside, order, sequence, type Board, type Kind, type Look, type Place } from './graph';

type Places = Record<string, Place>;
const GAP = 44;
/** Every pipe as a step away from the start of the drawing. */
const steps = (b: Board) => b.bonds.map((x): [string, string] => (x.means === 'needs' ? [x.to, x.from] : [x.from, x.to]));
const loose = (b: Board) => b.things.filter((t) => t.kind !== 'frame');
const box = (all: Place[]) => ({
  left: Math.min(...all.map((p) => p.x - p.w / 2)), right: Math.max(...all.map((p) => p.x + p.w / 2)),
  top: Math.min(...all.map((p) => p.y - p.h / 2)), bottom: Math.max(...all.map((p) => p.y + p.h / 2)),
});
export const bounds = (places: Place[]) => (places.length ? box(places) : { left: -150, right: 150, top: -100, bottom: 100 });

/** Rows of things, about as wide as they are tall. */
function rows(b: Board, ids: string[], from = { x: 0, y: 0 }, tall = 1.1): Places {
  const out: Places = {}, area = ids.reduce((sum, id) => sum + (b.flat[id]!.w + GAP / 2) * (b.flat[id]!.h + GAP / 2), 0);
  const wide = Math.max(Math.sqrt(area / tall), ...ids.map((id) => b.flat[id]!.w));
  let x = 0, y = 0, high = 0;
  for (const id of ids) {
    const p = b.flat[id]!;
    if (x && x + p.w > wide * 1.05) { x = 0; y += high + GAP / 2; high = 0; }
    out[id] = { ...p, x: from.x + x + p.w / 2, y: from.y + y + p.h / 2 };
    x += p.w + GAP / 2;
    high = Math.max(high, p.h);
  }
  return out;
}

/** Things that hang together by pipes, biggest group first. */
export function clusters(b: Board, ids = loose(b).map((t) => t.id)): string[][] {
  const left = new Set(ids), out: string[][] = [];
  for (const id of ids) {
    if (!left.has(id)) continue;
    const group = new Set([id]);
    for (const at of group) for (const x of b.bonds) for (const [p, q] of [[x.from, x.to], [x.to, x.from]]) if (p === at && left.has(q!)) group.add(q!);
    group.forEach((g) => left.delete(g));
    out.push([...group]);
  }
  return out.sort((p, q) => q.length - p.length);
}

/** One thing in the middle, the rest around it in rings. */
function mind(b: Board, ids: string[]): Places {
  const links = steps(b).filter(([x, y]) => ids.includes(x) && ids.includes(y));
  const near = (id: string) => links.flatMap(([x, y]) => (x === id ? [y] : y === id ? [x] : []));
  // The middle is where things start from: nothing leads to it. Between several, the one with the most around it.
  const starts = ids.filter((id) => !links.some(([, y]) => y === id));
  const root = [...(starts.length ? starts : ids)].sort((x, y) => near(y).length - near(x).length)[0]!;
  const kids = new Map<string, string[]>(), seen = new Set([root]);
  for (const id of seen) {
    const mine = [...new Set(near(id))].filter((k) => !seen.has(k));
    mine.forEach((k) => seen.add(k));
    kids.set(id, mine);
  }
  const room = (id: string): number => Math.max(1, kids.get(id)!.reduce((sum, k) => sum + room(k), 0));
  const rings: { id: string; turn: number; wide: number }[][] = [];
  const spread = (id: string, from: number, to: number, depth: number) => {
    (rings[depth] ??= []).push({ id, turn: (from + to) / 2, wide: to - from });
    let at = from;
    for (const k of kids.get(id)!) {
      const part = ((to - from) * room(k)) / room(id);
      spread(k, at, at + part, depth + 1);
      at += part;
    }
  };
  spread(root, -Math.PI / 2, Math.PI * 1.5, 0);
  // Start so that the first branch points straight up.
  const first = kids.get(root)![0], shift = first ? (Math.PI * 2 * room(first)) / room(root) / 2 : 0;
  const out: Places = {};
  let radius = 0, last = Math.max(b.flat[root]!.w, b.flat[root]!.h) / 2;
  const clear = 16, size = (id: string) => b.flat[id]!;
  rings.forEach((ring, depth) => {
    const big = Math.max(...ring.map(({ id }) => Math.hypot(size(id).w, size(id).h) / 2));
    const put = (r: number) => ring.map(({ id, turn }) => ({ ...size(id), x: Math.round(Math.cos(turn - shift) * r * 0.9), y: Math.round(Math.sin(turn - shift) * r) }));
    if (depth) {
      radius += last * 0.6 + big * 0.6 + 26;
      const taken = Object.values(out), hits = (all: Place[]) => all.some((p, i) => [...taken, ...all.slice(0, i)].some((q) => Math.abs(p.x - q.x) < (p.w + q.w) / 2 + clear && Math.abs(p.y - q.y) < (p.h + q.h) / 2 + clear));
      while (hits(put(radius))) radius += 12;
    }
    put(radius).forEach((p, i) => (out[ring[i]!.id] = p));
    last = big;
  });
  return out;
}

/** Top to bottom: each thing below everything that leads to it. */
function flow(b: Board, ids: string[]): Places {
  const all = steps(b).filter(([x, y]) => ids.includes(x) && ids.includes(y)), back = new Set<number>(), state = new Map<string, 1 | 2>();
  // A pipe that would close a circle is drawn, but does not decide who comes first.
  const walk = (id: string) => {
    state.set(id, 1);
    all.forEach(([x, y], i) => { if (x === id) { if (state.get(y) === 1) back.add(i); else if (!state.has(y)) walk(y); } });
    state.set(id, 2);
  };
  ids.filter((id) => !all.some(([, y]) => y === id)).forEach((id) => { if (!state.has(id)) walk(id); });
  ids.forEach((id) => { if (!state.has(id)) walk(id); });
  const links = all.filter((_, i) => !back.has(i)), level = new Map(ids.map((id) => [id, 0]));
  for (let again = true, turn = 0; again && turn <= ids.length; turn++) {
    again = false;
    for (const [x, y] of links) if (level.get(y)! <= level.get(x)!) { level.set(y, level.get(x)! + 1); again = true; }
  }
  const floors: string[][] = [];
  ids.forEach((id) => (floors[level.get(id)!] ??= []).push(id));
  const x = new Map<string, number>();
  const settle = (floor: string[]) => {
    const total = floor.reduce((sum, id) => sum + b.flat[id]!.w, 0) + GAP * (floor.length - 1);
    let at = -total / 2;
    for (const id of floor) { x.set(id, at + b.flat[id]!.w / 2); at += b.flat[id]!.w + GAP; }
  };
  floors.forEach(settle);
  // Each thing moves towards the middle of its neighbours, a few times over, so pipes cross less.
  for (let turn = 0; turn < 6; turn++) {
    for (const floor of turn % 2 ? [...floors].reverse() : floors) {
      const pull = (id: string) => { const n = links.flatMap(([p, q]) => (p === id ? [x.get(q)!] : q === id ? [x.get(p)!] : [])); return n.length ? n.reduce((s, v) => s + v, 0) / n.length : x.get(id)!; };
      const want = new Map(floor.map((id) => [id, pull(id)]));
      floor.sort((p, q) => want.get(p)! - want.get(q)!);
      settle(floor);
      if (floor.length === 1) x.set(floor[0]!, want.get(floor[0]!)!);
    }
  }
  const out: Places = {};
  let y = 0;
  for (const floor of floors) {
    const high = Math.max(...floor.map((id) => b.flat[id]!.h));
    for (const id of floor) out[id] = { ...b.flat[id]!, x: Math.round(x.get(id)!), y: Math.round(y + high / 2) };
    y += high + 66;
  }
  return out;
}

/** Left to right, stepping up and down so that it stays short. */
function time(b: Board, ids: string[]): Places {
  const line = sequence(b)?.filter((id) => ids.includes(id)) ?? [], rest = ids.filter((id) => !line.includes(id)), out: Places = {};
  let up = -Infinity, down = -Infinity, last = -Infinity;
  [...line, ...rest].forEach((id, i) => {
    const p = b.flat[id]!, high = i % 2 === 0, left = Math.max((high ? up : down) + 26, last + 60);
    out[id] = { ...p, x: Math.round((i ? left : 0) + p.w / 2), y: Math.round(high ? -p.h / 2 - 22 : p.h / 2 + 22) };
    last = out[id]!.x - p.w / 2;
    if (high) up = last + p.w; else down = last + p.w;
  });
  return out;
}

const HEAD = 46, PAD = 22;
/** Puts frames around what belongs in them, side by side. Loose things go underneath. */
function groups(b: Board): Places {
  const frames = b.things.filter((t) => t.kind === 'frame'), out: Places = {}, sized = { ...b, flat: { ...b.flat } };
  for (const f of frames) {
    const mine = rows(sized, inside(b, f.id).map((t) => t.id)), all = Object.values(mine), area = all.length ? box(all) : { left: 0, right: 200, top: 0, bottom: 90 };
    sized.flat[f.id] = { x: 0, y: 0, w: Math.max(area.right - area.left + PAD * 2, 200), h: area.bottom - area.top + PAD * 2 + HEAD };
    Object.assign(out, mine);
  }
  const spots = rows(sized, frames.map((f) => f.id), undefined, 0.9);
  for (const f of frames) {
    const p = spots[f.id]!;
    out[f.id] = p;
    for (const t of inside(b, f.id)) out[t.id] = { ...out[t.id]!, x: out[t.id]!.x + p.x - p.w / 2 + PAD, y: out[t.id]!.y + p.y - p.h / 2 + PAD + HEAD };
  }
  const others = loose(b).filter((t) => !t.in).map((t) => t.id);
  return { ...out, ...rows(b, others, { x: 0, y: frames.length ? box(Object.values(spots)).bottom + GAP : 0 }) };
}

/** Places for everything, in one of the looks. The information does not change. */
export function arrange(b: Board, look: Look): Places {
  if (look === 'groups') return groups(b);
  const all = clusters(b), joined = all.filter((c) => c.length > 1), single = all.filter((c) => c.length === 1).flat(), out: Places = {};
  let top = 0;
  const drop = (places: Places) => {
    const area = box(Object.values(places)), down = Object.keys(out).length ? top + GAP * 1.6 - area.top : 0;
    for (const [id, p] of Object.entries(places)) out[id] = { ...p, y: p.y + down };
    top = area.bottom + down;
  };
  // A time line is one line, joined or not.
  if (look === 'time') drop(time(b, loose(b).map((t) => t.id)));
  else {
    for (const c of joined) drop(look === 'mind' ? mind(b, c) : flow(b, c));
    if (single.length) {
      const list = rows(b, single, undefined, 0.8), area = box(Object.values(list));
      for (const p of Object.values(list)) p.x -= (area.left + area.right) / 2;
      drop(list);
    }
  }
  // Frames close around what is in them.
  for (const f of b.things.filter((t) => t.kind === 'frame')) out[f.id] = around(inside(b, f.id).map((t) => out[t.id]!), b.flat[f.id]!);
  return out;
}
export function around(all: Place[], old: Place): Place {
  if (!all.length) return old;
  const a = box(all), w = a.right - a.left + PAD * 2, h = a.bottom - a.top + PAD * 2 + HEAD;
  return { x: (a.left + a.right) / 2, y: (a.top + a.bottom - HEAD) / 2, w, h };
}
/** The shape a thing has in a look. Cards and photos stay what they are. */
export const shapeIn = (look: Look, kind: Kind, text: string): Kind => (kind === 'card' || kind === 'picture' || kind === 'frame' ? kind : look === 'mind' ? 'bubble' : look === 'flow' ? (/[?？]\s*$/.test(text) ? 'choice' : 'step') : look === 'time' ? 'step' : kind);
/** Which look suits what is there. */
export const suits = (b: Board): Look => (b.things.some((t) => t.kind === 'frame') ? 'groups' : order(b).length > b.bonds.length / 2 ? 'flow' : 'mind');
