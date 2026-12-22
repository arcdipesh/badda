/**
 * What a board knows, kept apart from how it looks. `things` and `bonds` are the information; `flat` is one way to
 * lay it out. A 3D view would be a second set of places beside `flat`, with the same information.
 */
export type Kind = 'bubble' | 'card' | 'step' | 'choice' | 'picture' | 'frame';
export type Tint = 'plain' | 'sky' | 'sage' | 'rose';
/**
 * What a pipe means, always read from `from` to `to`:
 * from "goes with", "has", "comes before", "needs", "looks after" or "gives to" to.
 */
export type Meaning = 'with' | 'has' | 'then' | 'needs' | 'owns' | 'gives';
export type Look = 'mind' | 'flow' | 'time' | 'groups';

export interface Thing {
  id: string;
  kind: Kind;
  text: string;
  tint?: Tint;
  /** Named facts, such as the columns of a table: { District: 'Kaski' }. */
  facts?: Record<string, string>;
  /** Where the photo is kept on the device. */
  picture?: string;
  /** The frame it belongs to. Belonging is a fact, not where it happens to lie. */
  in?: string;
}
export interface Bond { id: string; from: string; to: string; means: Meaning }
/** The middle, and the size. */
export interface Place { x: number; y: number; w: number; h: number }
export interface Board {
  v: 1;
  id: string;
  title: string;
  things: Thing[];
  bonds: Bond[];
  flat: Record<string, Place>;
  /** How it was last laid out. Gone once someone moves things by hand. */
  look?: Look;
  /** For the next id. */
  count: number;
  /** When it last changed. */
  at: number;
}

export const empty = (id: string): Board => ({ v: 1, id, title: '', things: [], bonds: [], flat: {}, count: 0, at: 0 });
export const thing = (b: Board, id: string) => b.things.find((t) => t.id === id);
export const inside = (b: Board, frame: string) => b.things.filter((t) => t.in === frame);

/** Roughly how wide a line of text is. Nepali marks above and below a letter take no room. */
const width = (text: string) => [...text.replace(/\p{M}/gu, '')].reduce((sum, c) => sum + (/[ilj.,:;|'!()[\] ]/.test(c) ? 5.4 : /[\u0900-\u097f]/.test(c) ? 13 : /[MWmw@A-Z]/.test(c) ? 14.6 : 10.6), 0);
function lines(text: string, room: number) {
  let count = 0;
  for (const part of text.split('\n')) {
    let used = 0;
    count++;
    for (const word of part.split(/\s+/)) {
      const w = width(word) + 5;
      if (used && used + w > room) { count++; used = 0; }
      used += w;
      while (used > room + 5) { count++; used -= room; }
    }
  }
  return count;
}
const LINE = 27;
/** A size that holds the text. */
export function fit({ kind, text, facts }: Pick<Thing, 'kind' | 'text' | 'facts'>): { w: number; h: number } {
  if (kind === 'picture') return { w: 220, h: 170 };
  if (kind === 'frame') return { w: 320, h: 240 };
  const longest = Math.max(...text.split(/\s+/).map(width), 0), whole = width(text);
  // A round shape holds less than the box around it.
  const round = kind === 'bubble' ? 1.32 : kind === 'choice' ? 1.75 : 1;
  const room = Math.max(longest + 6, Math.min(kind === 'card' ? 230 : 180, whole + 6), kind === 'card' && facts ? 200 : 0);
  const rows = lines(text, room) + (facts ? Object.entries(facts).reduce((n, [k, v]) => n + lines(`${k}: ${v}`, room * 1.12) * 0.9, 0.3) : 0);
  return { w: Math.round(Math.max(kind === 'choice' ? 130 : 84, room * round + (kind === 'bubble' ? 14 : 34))), h: Math.round(Math.max(kind === 'bubble' ? 66 : 54, rows * LINE * round + 24)) };
}

const changed = (b: Board, next: Partial<Board>): Board => ({ ...b, ...next });
export const overlap = (a: Place, b: Place, gap = 0) => Math.abs(a.x - b.x) < (a.w + b.w) / 2 + gap && Math.abs(a.y - b.y) < (a.h + b.h) / 2 + gap;
/** The nearest free spot around a point, looking in growing circles. */
export function free(b: Board, near: { x: number; y: number }, size: { w: number; h: number }, ignore: string[] = []): Place {
  const taken = b.things.filter((t) => t.kind !== 'frame' && !ignore.includes(t.id)).map((t) => b.flat[t.id]!);
  for (let ring = 0; ring < 60; ring++) {
    const steps = Math.max(1, ring * 6);
    for (let i = 0; i < steps; i++) {
      const turn = (i / steps) * Math.PI * 2, at = { x: Math.round(near.x + Math.cos(turn) * ring * 38), y: Math.round(near.y + Math.sin(turn) * ring * 34), ...size };
      if (!taken.some((p) => overlap(p, at, 22))) return at;
    }
  }
  return { ...near, ...size };
}

export interface New { text: string; kind?: Kind; tint?: Tint; facts?: Record<string, string>; picture?: string; in?: string; at?: { x: number; y: number }; size?: { w: number; h: number } }
export function add(b: Board, what: New): { board: Board; id: string } {
  const { at, size, ...rest } = what, id = `t${b.count + 1}`, made: Thing = { kind: 'bubble', ...rest, id };
  const place = { ...(at ?? { x: 0, y: 0 }), ...(size ?? fit(made)) };
  return { id, board: changed(b, { count: b.count + 1, things: [...b.things, made], flat: { ...b.flat, [id]: place } }) };
}
/** Joins two things. The same pair keeps one pipe: a new meaning replaces the old one. */
export function join(b: Board, from: string, to: string, means: Meaning): Board {
  if (from === to || !thing(b, from) || !thing(b, to)) return b;
  const old = b.bonds.find((x) => (x.from === from && x.to === to) || (x.from === to && x.to === from));
  if (old) return changed(b, { bonds: b.bonds.map((x) => (x === old ? { ...x, from, to, means } : x)) });
  return changed(b, { count: b.count + 1, bonds: [...b.bonds, { id: `b${b.count + 1}`, from, to, means }] });
}
export function remove(b: Board, ids: string[]): Board {
  const gone = new Set(ids);
  return changed(b, {
    things: b.things.filter((t) => !gone.has(t.id)).map((t) => (t.in && gone.has(t.in) ? { ...t, in: undefined } : t)),
    bonds: b.bonds.filter((x) => !gone.has(x.id) && !gone.has(x.from) && !gone.has(x.to)),
    flat: Object.fromEntries(Object.entries(b.flat).filter(([id]) => !gone.has(id))),
  });
}
/** Changes a thing. New words or another shape get a new size around the same middle. */
export function change(b: Board, id: string, now: Partial<Omit<Thing, 'id'>>): Board {
  const old = thing(b, id);
  if (!old) return b;
  const next = { ...old, ...now }, place = b.flat[id]!, resize = next.kind !== 'frame' && (next.kind !== old.kind || next.text !== old.text) && next.kind !== 'picture';
  return changed(b, { things: b.things.map((t) => (t === old ? next : t)), flat: resize ? { ...b.flat, [id]: { ...place, ...fit(next) } } : b.flat });
}
export const place = (b: Board, places: Record<string, Place>): Board => changed(b, { flat: { ...b.flat, ...places } });
/** The title stays what someone called it. Without a name, the first thing gives it one. */
export const titleOf = (b: Board) => b.title || b.things.find((t) => t.text)?.text || '';

/* ---- finding things by name ---- */

const plain = (text: string) => text.normalize('NFC').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim();
/** The thing someone means by a name: the same words, then a start, then any part. The shortest wins. */
export function named(b: Board, name: string): Thing | undefined {
  const want = plain(name);
  if (!want) return undefined;
  const all = b.things.map((t) => ({ t, is: plain(t.text) })).filter((x) => x.is).sort((a, c) => a.is.length - c.is.length);
  const words = want.split(' ');
  return (all.find((x) => x.is === want) ?? all.find((x) => x.is.startsWith(`${want} `) || (want.length > 2 && x.is.startsWith(want))) ?? all.find((x) => want.length > 2 && ` ${x.is}`.includes(` ${want}`))
    ?? all.find((x) => words.length > 1 && words.every((w) => x.is.split(' ').some((y) => y === w || (w.length > 3 && y.startsWith(w))))))?.t;
}

/* ---- what the pipes say ---- */

/** "A then B" and "B needs A" both say that A comes first. */
export const order = (b: Board): [before: string, after: string][] => b.bonds.flatMap((x): [string, string][] => (x.means === 'then' ? [[x.from, x.to]] : x.means === 'needs' ? [[x.to, x.from]] : []));
/** Everything reached from `start` along these steps, nearest first, without `start` itself. */
export function reach(steps: [string, string][], start: string): string[] {
  const seen = new Set([start]);
  for (const at of seen) for (const [from, to] of steps) if (from === at) seen.add(to);
  return [...seen].slice(1);
}
/** What must come before a thing, first things first. */
export function before(b: Board, id: string): string[] {
  const all = new Set(reach(order(b).map(([x, y]) => [y, x]), id));
  return (sequence(b) ?? [...all].reverse()).filter((x) => all.has(x));
}
/** What waits for a thing. */
export const after = (b: Board, id: string) => {
  const all = new Set(reach(order(b), id));
  return (sequence(b) ?? [...all]).filter((x) => all.has(x));
};
/** All ordered things so that each comes after what it needs. Null when they go round in a circle. */
export function sequence(b: Board): string[] | null {
  const steps = order(b), left = new Set(steps.flat()), out: string[] = [];
  const rank = new Map(b.things.map((t, i) => [t.id, i]));
  while (left.size) {
    const next = [...left].filter((id) => !steps.some(([from, to]) => to === id && left.has(from))).sort((x, y) => rank.get(x)! - rank.get(y)!)[0];
    if (!next) return null;
    left.delete(next);
    out.push(next);
  }
  return out;
}
/** A circle of things that wait for each other, if there is one. */
export function circle(b: Board): string[] | null {
  const steps = order(b);
  for (const [from, to] of steps) {
    // The shortest way back from `to` to `from`.
    const came = new Map([[to, '']]);
    for (const at of came.keys()) for (const [x, y] of steps) if (x === at && !came.has(y)) came.set(y, at);
    if (!came.has(from)) continue;
    const loop: string[] = [];
    for (let at = from; at; at = came.get(at)!) loop.unshift(at);
    return loop;
  }
  return null;
}

/** The board as an indented list. Pipes that are not part of the list are left to `sentences`. */
export function outline(b: Board): { text: string; depth: number }[] {
  const out: { text: string; depth: number }[] = [], seen = new Set<string>();
  const kids = (id: string) => b.things.filter((t) => t.in === id || b.bonds.some((x) => x.means === 'has' && x.from === id && x.to === t.id));
  const visit = (t: Thing, depth: number) => {
    if (seen.has(t.id)) return;
    seen.add(t.id);
    if (t.text) out.push({ text: t.text, depth });
    kids(t.id).forEach((k) => visit(k, depth + 1));
  };
  const child = new Set(b.things.flatMap((t) => kids(t.id).map((k) => k.id)));
  b.things.filter((t) => !child.has(t.id)).forEach((t) => visit(t, 0));
  // Whatever goes round in a circle has no top.
  b.things.forEach((t) => visit(t, 0));
  return out;
}
