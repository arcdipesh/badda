/** Carries out what was asked. Returns the new board, what to say about it and what to light up. */
import { listed, nodes, type Command, type Node } from './ask';
import { add, after, before, change, circle, empty, fit, free, inside, join, named, order, place, reach, remove, sequence, thing, titleOf, type Board, type Kind, type Look, type Meaning, type New, type Tint } from './graph';
import { arrange, around, shapeIn, suits } from './layout';

export interface Outcome {
  board: Board;
  /** A line from data/replies.json. */
  say: string;
  values?: Record<string, string>;
  /** Things and pipes that answer the question. */
  lit?: string[];
  picked?: string[];
  /** More than fits in what Badda says: names, one after another. */
  names?: string[];
  /** Show these on the screen: the picked ones, or everything. */
  look?: 'all' | 'picked';
}
/** The board is not what the sentence is about. */
export type Answer = Outcome | null;

const text = (b: Board, id: string) => thing(b, id)?.text || '…';
/** Lays everything out again, in the look it has or the one that suits it. */
export function laid(b: Board, look: Look = b.look ?? suits(b)): Board {
  let next = b;
  for (const t of b.things) next = change(next, t.id, { kind: shapeIn(look, t.kind, t.text) });
  if (look !== 'groups') next = place(next, Object.fromEntries(next.things.filter((t) => t.kind !== 'picture' && t.kind !== 'frame').map((t) => [t.id, { ...next.flat[t.id]!, ...biggest(next, t.id) }])));
  return { ...place(next, arrange(next, look)), look };
}
/** Someone may have made a thing bigger by hand. It never gets too small for its words. */
const biggest = (b: Board, id: string) => { const now = b.flat[id]!, need = fit(thing(b, id)!); return { w: Math.max(now.w, need.w), h: Math.max(now.h, need.h) }; };

/** Adds a tree of names. Names that are already there are used, not repeated. */
function grow(b: Board, tree: Node[], kind: Kind | undefined, look: Look, under?: string, means: Meaning = 'has', reuse = true): { board: Board; ids: string[] } {
  let board = b;
  const ids: string[] = [];
  for (const node of tree) {
    const old = reuse && node.text ? board.things.find((t) => t.text.toLowerCase() === node.text.toLowerCase() && t.id !== under) : undefined;
    let id = old?.id;
    if (!id) {
      const shape = kind ?? shapeIn(look, 'bubble', node.text), near = under ? board.flat[under]! : middle(board), size = fit({ kind: shape, text: node.text });
      const spot = free(board, under ? { x: near.x, y: near.y + near.h / 2 + size.h / 2 + 50 } : near, size);
      ({ board, id } = add(board, { text: node.text, kind: shape, at: spot }));
    }
    if (under) board = join(board, under, id, means);
    ids.push(id);
    board = grow(board, node.kids, kind, look, id, 'has', reuse).board;
  }
  return { board, ids };
}
const middle = (b: Board) => { const all = Object.values(b.flat); return all.length ? { x: all.reduce((s, p) => s + p.x, 0) / all.length, y: all.reduce((s, p) => s + p.y, 0) / all.length, w: 0, h: 0 } : { x: 0, y: 0, w: 0, h: 0 }; };
const chain = (b: Board, ids: string[], means: Meaning = 'then') => ids.slice(1).reduce((now, id, i) => join(now, ids[i]!, id, means), b);

/** A board from an indented list: one top line is the middle, several hang from the title. */
export function fromList(b: Board, content: string, title: string): Board {
  let tree = listed(content);
  if (tree.length > 1) tree = [{ text: title, kids: tree }];
  return laid({ ...grow(b, tree, undefined, 'mind', undefined, 'has', false).board, title: b.title || tree[0]?.text || title }, 'mind');
}
const MOST = 200;
/** One card a row. The first column names it, the others are its facts. */
export function fromTable(b: Board, table: string[][], title: string): { board: Board; left: number } {
  const [head = [], ...body] = table;
  let board = b;
  for (const row of body.slice(0, MOST)) {
    const facts = Object.fromEntries(head.slice(1).map((h, i) => [h.trim() || String(i + 2), (row[i + 1] ?? '').trim()]).filter(([, v]) => v));
    ({ board } = add(board, { text: (row[0] ?? '').trim() || '…', kind: 'card', facts }));
  }
  return { board: { ...place(board, arrange(board, 'groups')), title: b.title || title, look: 'groups' }, left: Math.max(0, body.length - MOST) };
}
/** Commas, tabs or semicolons, with quotes. */
export function cells(content: string): string[][] {
  const first = content.split(/\r?\n/, 1)[0]!, mark = ['\t', ';', ','].sort((x, y) => first.split(y).length - first.split(x).length)[0]!;
  const rows: string[][] = [[]];
  let now = '', quoted = false;
  for (let i = 0; i < content.length; i++) {
    const c = content[i]!;
    if (quoted) { if (c !== '"') now += c; else if (content[i + 1] === '"') { now += c; i++; } else quoted = false; }
    else if (c === '"' && !now) quoted = true;
    else if (c === mark) { rows.at(-1)!.push(now); now = ''; }
    else if (c === '\n') { rows.at(-1)!.push(now.replace(/\r$/, '')); now = ''; rows.push([]); }
    else now += c;
  }
  rows.at(-1)!.push(now);
  return rows.filter((r) => r.some((c) => c.trim()));
}

/** Puts things into named frames and lays the board out by them. */
function framed(b: Board, sorted: Map<string, string[]>): Board {
  // A new way of grouping replaces the frames that grouping made before.
  let board = remove(b, b.things.filter((t) => t.kind === 'frame').map((t) => t.id));
  for (const [name, ids] of sorted) {
    let id: string;
    ({ board, id } = add(board, { text: name, kind: 'frame' }));
    for (const x of ids) board = change(board, x, { in: id });
  }
  return laid(board, 'groups');
}

export function act(b: Board, c: Command, picked: string[], word: (key: string) => string = (k) => k): Answer {
  const find = (name: string) => named(b, name);
  const missing = (name: string): Outcome => ({ board: b, say: 'board-missing', values: { name } });
  /** The things that names stand for, or the selected ones for "these". Null when a name is not there. */
  const all = (list: string[]): { ids: string[]; gone?: string } => {
    if (!list.length) return { ids: picked.filter((id) => thing(b, id)) };
    const found = list.map((n) => [n, find(n)?.id] as const);
    return { ids: found.flatMap(([, id]) => (id ? [id] : [])), gone: found.find(([, id]) => !id)?.[0] };
  };
  const none: Outcome = { board: b, say: 'board-pick' };
  /** New things take part in the layout, unless someone placed things by hand. */
  const again = (board: Board) => (b.look || !b.things.length ? laid(board, b.look) : board);

  switch (c.do) {
    case 'new': {
      const start = { ...empty(b.id), count: b.count, title: c.title || c.nodes[0]?.text || '' };
      if (!c.title && !c.nodes.length) return { board: { ...start, look: c.look }, say: 'board-empty' };
      if (c.look === 'mind') {
        const tree = c.title ? [{ text: c.title, kids: c.nodes }] : c.nodes;
        const { board, ids } = grow(start, tree, undefined, 'mind');
        const done = laid(board, 'mind');
        return { board: done, say: c.nodes.length ? 'board-made' : 'board-more', values: { count: String(done.things.length) }, picked: c.nodes.length ? [] : ids, look: 'all' };
      }
      if (!c.nodes.length) {
        const { board, ids } = grow(start, [{ text: c.title, kids: [] }], undefined, c.look);
        return { board: laid(board, c.look), say: 'board-more', picked: ids, look: 'all' };
      }
      const { board, ids } = grow(start, c.nodes, undefined, c.look);
      const done = laid(chain(board, ids), c.look);
      return { board: done, say: 'board-made', values: { count: String(done.things.length) }, look: 'all' };
    }
    case 'chain': {
      const { board, ids } = grow(b, c.names.map((t) => ({ text: t, kids: [] })), undefined, b.look && b.look !== 'mind' ? b.look : 'flow');
      return looped({ board: b.things.length ? again(chain(board, ids)) : laid(chain(board, ids), 'flow'), say: 'board-joined', look: 'all' });
    }
    case 'look': {
      if (!b.things.length) return { board: { ...b, look: c.look }, say: 'board-empty' };
      return { board: laid(b, c.look), say: 'board-laid', look: 'all' };
    }
    case 'tidy': return b.things.length ? { board: laid(b), say: 'board-laid', look: 'all' } : { board: b, say: 'board-empty' };
    case 'join': {
      const left = all(c.names), right = c.to.length ? all(c.to) : { ids: [] as string[] };
      if (!c.sure) {
        // "The photo needs to be smaller" is not about the board. One of the two names must be on it.
        if ((!c.names.length || !c.to.length) && !picked.length) return null;
        if (!left.ids.length && !right.ids.length) return null;
      } else if (left.gone && !find(left.gone)) {
        if (!left.ids.length && !right.ids.length) return missing(left.gone);
      }
      const look = b.look && b.look !== 'groups' ? b.look : suits(b);
      const made = (list: string[], had: string[], from: Board) => (list.length ? grow(from, list.map((t) => ({ text: named(from, t)?.text ?? t, kids: [] })), undefined, look) : { board: from, ids: had });
      const x = made(c.names, left.ids, b), y = c.to.length ? made(c.to, right.ids, x.board) : { board: x.board, ids: c.sure ? [] : [] };
      let board = y.board;
      if (c.to.length) for (const p of x.ids) for (const q of y.ids) board = c.back ? join(board, q, p, c.means) : join(board, p, q, c.means);
      else {
        if (x.ids.length < 2) return none;
        // Several at once: the first joins all the others.
        for (const id of x.ids.slice(1)) board = join(board, x.ids[0]!, id, c.means);
      }
      return looped({ board: again(board), say: 'board-joined', look: board.things.length > b.things.length ? 'all' : undefined });
    }
    case 'add': {
      const under = c.under ? find(c.under)?.id : c.kind === 'frame' || c.kind === 'card' ? undefined : picked.length === 1 && thing(b, picked[0]!)?.kind !== 'frame' ? picked[0] : undefined;
      if (c.under && !under) return missing(c.under);
      const frame = under && thing(b, under)?.kind === 'frame' ? under : undefined;
      const look = b.look ?? suits(b), { board, ids } = grow(b, c.nodes, c.kind, look, frame ? undefined : under, look === 'flow' && !c.under ? 'then' : 'has');
      let next = board;
      if (frame) for (const id of ids) next = change(next, id, { in: frame });
      const blank = c.nodes.length === 1 && !c.nodes[0]!.text;
      return { board: again(next), say: blank ? 'board-name' : 'board-added', values: { count: String(ids.length) }, picked: blank ? ids : under && !frame ? [under] : [], look: 'all' };
    }
    case 'remove': {
      const { ids, gone } = all(c.names);
      // "Remove the background" may be about a photo.
      if (gone && !ids.length) return null;
      if (gone) return missing(gone);
      return ids.length ? { board: again(remove(b, ids)), say: 'board-removed', picked: [] } : none;
    }
    case 'rename': {
      const id = c.name ? find(c.name)?.id : picked[0];
      if (!id) return c.name && /^(?:it|this|(?:the )?board)$/i.test(c.name) ? { board: { ...b, title: c.to }, say: 'board-named' } : c.name ? missing(c.name) : none;
      return { board: change(b, id, { text: c.to }), say: 'board-named' };
    }
    case 'tint': {
      const { ids, gone } = all(c.names);
      if (gone && !ids.length) return null;
      return ids.length ? { board: ids.reduce((now, id) => change(now, id, { tint: c.tint }), b), say: 'board-coloured' } : none;
    }
    case 'gather': {
      const { ids, gone } = all(c.names);
      if (gone) return ids.length ? missing(gone) : null;
      if (!ids.length) return none;
      let board = b, frame = b.things.find((t) => t.kind === 'frame' && t.text.toLowerCase() === c.as.toLowerCase())?.id;
      if (!frame) ({ board, id: frame } = add(board, { text: c.as, kind: 'frame' }));
      for (const id of ids) if (id !== frame) board = change(board, id, { in: frame });
      return { board: laid(board, 'groups'), say: 'board-grouped', values: { count: String(board.things.filter((t) => t.kind === 'frame').length) }, look: 'all' };
    }
    case 'group': {
      const things = b.things.filter((t) => t.kind !== 'frame'), sorted = new Map<string, string[]>(), by = c.by.toLowerCase();
      const put = (key: string, id: string) => sorted.set(key, [...(sorted.get(key) ?? []), id]);
      const column = [...new Set(things.flatMap((t) => Object.keys(t.facts ?? {})))].find((k) => k.toLowerCase() === by) ?? [...new Set(things.flatMap((t) => Object.keys(t.facts ?? {})))].find((k) => k.toLowerCase().startsWith(by) || by.startsWith(k.toLowerCase()));
      const other = word('other');
      if (column) things.forEach((t) => put(t.facts?.[column] ?? other, t.id));
      else if (/^(?:colou?rs?|rang|रङ)$/.test(by)) things.forEach((t) => put(word(t.tint ?? 'plain'), t.id));
      else if (/^(?:types?|kinds?|shapes?|prakar|प्रकार)$/.test(by)) things.forEach((t) => put(word(t.kind), t.id));
      else if (/^(?:tags?|labels?|categor(?:y|ies)|topics?|bishaya|विषय|hashtags?)$/.test(by)) {
        const tag = (t: string) => /#([\p{L}\p{M}\p{N}_-]+)/u.exec(t)?.[1];
        if (things.some((t) => tag(t.text))) things.forEach((t) => put(tag(t.text) ?? other, t.id));
        else {
          // Without tags, the branches are the categories.
          const has = b.bonds.filter((x) => x.means === 'has').map((x): [string, string] => [x.from, x.to]), child = new Set(has.map(([, y]) => y));
          const tops = things.filter((t) => !child.has(t.id) && has.some(([x]) => x === t.id)), heads = tops.length === 1 ? has.filter(([x]) => x === tops[0]!.id).map(([, y]) => y) : tops.map((t) => t.id);
          const real = heads.filter((h) => has.some(([x]) => x === h));
          if (!real.length) return { board: b, say: 'board-tags' };
          const done = new Set<string>();
          for (const h of real) for (const id of reach(has, h)) if (!done.has(id)) { done.add(id); put(text(b, h), id); }
          // The branch gives its name to the frame, so it does not stand inside as well.
          const rest = things.filter((t) => !done.has(t.id) && !real.includes(t.id));
          rest.forEach((t) => put(other, t.id));
          real.filter((h) => !done.has(h)).forEach((h) => put(text(b, h), h));
        }
      } else return { board: b, say: 'board-tags' };
      if (sorted.has(other)) { const last = sorted.get(other)!; sorted.delete(other); sorted.set(other, last); }
      const board = framed(b, sorted);
      return { board, say: 'board-grouped', values: { count: String(sorted.size) }, look: 'all' };
    }
    case 'ask': {
      if (c.what === 'circle') { const loop = circle(b); return loop ? { board: b, say: 'board-loop', names: [...loop, loop[0]!].map((id) => text(b, id)), lit: lights(b, loop) } : { board: b, say: 'board-no-loop' }; }
      if (c.what === 'order') {
        const line = sequence(b);
        if (!line) return act(b, { do: 'ask', what: 'circle', name: '' }, picked);
        return line.length ? { board: b, say: 'board-order', names: line.map((id) => text(b, id)), lit: lights(b, line) } : { board: b, say: 'board-no-order' };
      }
      const t = c.name && !/^(?:this|it|yo|yeslai|यो|यसलाई)$/i.test(c.name) ? find(c.name) : thing(b, picked[0] ?? '');
      if (!t) return c.name ? null : none;
      const ids = c.what === 'before' ? before(b, t.id) : c.what === 'after' ? after(b, t.id)
        : c.what === 'owner' ? b.bonds.filter((x) => x.means === 'owns' && x.to === t.id).map((x) => x.from)
        : b.bonds.flatMap((x) => (x.from === t.id ? [x.to] : x.to === t.id ? [x.from] : []));
      if (!ids.length) return { board: b, say: 'board-nothing', values: { name: t.text }, lit: [t.id] };
      return { board: b, say: `board-${c.what}`, values: { name: t.text }, names: ids.map((id) => text(b, id)), lit: lights(b, [t.id, ...ids], c.what === 'owner' ? 'owns' : undefined) };
    }
    case 'find': { const t = find(c.name); return t ? { board: b, say: 'board-found', picked: [t.id], look: 'picked' } : null; }
    case 'clear': return { board: { ...empty(b.id), count: b.count }, say: 'board-removed', picked: [] };
    default: return null;
  }
}
/** The things and the pipes between them. */
const lights = (b: Board, ids: string[], means?: Meaning) => { const on = new Set(ids); return [...ids, ...b.bonds.filter((x) => on.has(x.from) && on.has(x.to) && (!means || x.means === means)).map((x) => x.id)]; };
/** Things that wait for each other can never start. Say so as soon as it happens. */
function looped(out: Outcome): Outcome {
  const loop = circle(out.board);
  return loop ? { ...out, say: 'board-loop', names: [...loop, loop[0]!].map((id) => text(out.board, id)), lit: lights(out.board, loop) } : out;
}

/** Bare names, once Badda has asked what goes around the middle, or whenever there are commas. */
export function bare(b: Board, raw: string, picked: string[], waiting: boolean): Outcome | null {
  const list = nodes(raw.replace(/->|→/g, ','));
  if (!(list.length > 1 || (waiting && raw.trim().split(/\s+/).length <= 4)) || (!b.things.length && !waiting)) return null;
  // Badda asked what the board is about. One name is the middle, several are the things on it.
  if (!b.things.length) return act(b, { do: 'new', look: b.look ?? 'mind', title: list.length > 1 ? '' : list[0]!.text, nodes: list.length > 1 ? list : [] }, picked);
  return act(b, { do: 'add', nodes: list, under: undefined }, picked);
}

/** What each pipe says, in words. `say` holds a sentence for every meaning. */
export const sentences = (b: Board, say: (means: Meaning) => string) => b.bonds.filter((x) => x.means !== 'has').map((x) => say(x.means).replace('{a}', text(b, x.from)).replace('{b}', text(b, x.to)));
export { around, inside, order, titleOf, type New, type Tint };
