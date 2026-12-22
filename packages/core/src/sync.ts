import { fingerprint, openSealed, sealFile, secretWord } from './sealed';

/**
 * Keeps a few lists the same on several devices, without accounts.
 * One code opens everything: the place where the lists are kept and the key that locks them both come from it.
 */

/** No I, L, O or U, so that a code read aloud or copied by hand stays right. */
const LETTERS = '0123456789ABCDEFGHJKMNPQRSTVWXYZ', LENGTH = 25;
export function newCode(): string {
  return [...crypto.getRandomValues(new Uint8Array(LENGTH))].map((n) => LETTERS[n % 32]).join('');
}
export const showCode = (code: string) => code.match(/.{5}/g)!.join('-');
/** Takes a code as typed, or a whole link that ends in one. Null when it cannot be one. */
export function readCode(text: string): string | null {
  const code = text.trim().replace(/^.*\/#\/sync\//, '').toUpperCase().replace(/[\s-]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');
  return code.length === LENGTH && [...code].every((c) => LETTERS.includes(c)) ? code : null;
}
/** The server sees only the first. Nobody can work out the code, or the key, from it. */
export const placeOf = async (code: string) => (await fingerprint(`badda sync place ${code}`)).slice(0, 22);
const keyOf = (code: string) => fingerprint(`badda sync key ${code}`);

/* ---- what is kept the same ---- */

/** `one` is a single value, `lines` one entry a line, `list` a JSON list of things with an id, `map` a JSON object. */
type Shape = 'one' | 'lines' | 'list' | 'map';
/** `most` keeps the first ones, or the last ones when it is below zero: the new ones either way. */
export const SYNCED: Record<string, { shape: Shape; most: number }> = {
  lang: { shape: 'one', most: 1 },
  recent: { shape: 'lines', most: 20 },
  'papers.saved': { shape: 'list', most: 300 },
  'typing.choices': { shape: 'map', most: -500 },
};
export type Lists = Record<string, string>;
export interface Snapshot {
  /** How many times each device has written. It tells an old copy from a new one. */
  seen: Record<string, number>;
  lists: Lists;
}

type Entries = Map<string, string>;
function entries(shape: Shape, text: string | undefined): Entries {
  if (!text) return new Map();
  if (shape === 'one') return new Map([['', text]]);
  if (shape === 'lines') return new Map(text.split('\n').filter(Boolean).map((l) => [l, l]));
  try {
    const data = JSON.parse(text) as unknown;
    if (shape === 'list') return new Map((Array.isArray(data) ? data as { id?: unknown }[] : []).filter((d) => typeof d?.id === 'string').map((d) => [d.id as string, JSON.stringify(d)]));
    return new Map(Object.entries(data && typeof data === 'object' && !Array.isArray(data) ? data : {}).map(([k, v]) => [k, JSON.stringify(v)]));
  } catch {
    return new Map();
  }
}
function text(shape: Shape, all: Entries): string {
  const values = [...all.values()];
  if (shape === 'one') return values[0] ?? '';
  if (shape === 'lines') return values.join('\n');
  // `__proto__` and friends must come out as ordinary names.
  return shape === 'list' ? `[${values.join()}]` : `{${[...all].map(([k, v]) => `${JSON.stringify(k)}:${v}`).join()}}`;
}

/** What each side added or took away since `base` is kept. When both changed the same thing, mine stays. */
export function joinLists(key: string, base: string | undefined, mine: string | undefined, theirs: string | undefined): string {
  // Only one side moved: its list is taken as it stands, order and all. Otherwise two devices could reorder each other's lists for ever.
  if (theirs === undefined || theirs === base || theirs === mine) return mine ?? '';
  if (mine === base && mine !== undefined) return theirs;
  const { shape, most } = SYNCED[key]!, [b, m, t] = [entries(shape, base), entries(shape, mine), entries(shape, theirs)];
  const out: Entries = new Map();
  for (const k of new Set([...m.keys(), ...t.keys()])) {
    const [was, here, there] = [b.get(k), m.get(k), t.get(k)];
    const now = here === there || there === was ? here : here === was ? there : here ?? there;
    if (now !== undefined) out.set(k, now);
  }
  const kept = [...out];
  if (kept.length === t.size && kept.every(([k, v]) => t.get(k) === v)) return theirs;
  return text(shape, new Map(most < 0 ? kept.slice(most) : kept.slice(0, most)));
}

/**
 * One round: what this device should hold now, what to send (null when the kept copy already says it), and what to remember for next time.
 * `busy` lists are open in a tool. If the other side changed one, it waits for the next round.
 */
export function settle(device: string, mine: Lists, base: Snapshot, kept: Snapshot | null, busy: (key: string) => boolean = () => false): { lists: Lists; send: Snapshot | null; base: Snapshot } {
  // A copy from before my last one, or one that another device wrote over mine without seeing it: nothing may be taken as deleted.
  const newer = !!kept && Object.entries(base.seen).every(([d, n]) => (kept.seen[d] ?? 0) >= n);
  const lists: Lists = {}, send: Lists = { ...kept?.lists }, next: Lists = {};
  for (const key of Object.keys(SYNCED)) {
    const was = newer ? base.lists[key] : undefined, joined = kept ? joinLists(key, was, mine[key], kept.lists[key]) : mine[key] ?? '';
    if (busy(key) && joined !== (mine[key] ?? '')) {
      lists[key] = mine[key] ?? '';
      if (was !== undefined) next[key] = was;
    } else lists[key] = send[key] = next[key] = joined;
  }
  const seen = { ...base.seen };
  for (const [d, n] of Object.entries(kept?.seen ?? {})) seen[d] = Math.max(seen[d] ?? 0, n);
  const changed = !kept || !newer || Object.keys(send).some((k) => send[k] !== (kept.lists[k] ?? ''));
  if (changed) seen[device] = (seen[device] ?? 0) + 1;
  return { lists, send: changed ? { seen, lists: send } : null, base: { seen, lists: next } };
}

export const newDevice = () => secretWord(6);
export async function lockLists(code: string, snapshot: Snapshot): Promise<Uint8Array> {
  return (await sealFile('lists', new TextEncoder().encode(JSON.stringify(snapshot)), await keyOf(code))).sealed;
}
/** Throws when the code is wrong or anything was changed on the way. */
export async function openLists(code: string, sealed: Uint8Array): Promise<Snapshot> {
  const found = JSON.parse(new TextDecoder().decode((await openSealed(sealed, await keyOf(code))).file)) as Partial<Snapshot>;
  const good = <V>(o: unknown, type: string) => Object.fromEntries(Object.entries(o ?? {}).filter(([, v]) => typeof v === type)) as Record<string, V>;
  return { seen: good<number>(found.seen, 'number'), lists: good<string>(found.lists, 'string') };
}
