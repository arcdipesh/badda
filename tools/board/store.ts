/** The open board. It lives outside the screen, so asking for something else and coming back changes nothing. */
import { signal } from '@preact/signals';
import type { Platform } from '@badda/core';
import { empty, titleOf, type Board } from './graph';

export interface Entry { id: string; title: string; at: number }
const LIST = 'board.list', OPEN = 'board.open', key = (id: string) => `board:${id}`;

export const board = signal<Board | null>(null);
export const past = signal<Board[]>([]);
export const future = signal<Board[]>([]);
export const saved = signal<Entry[]>([]);
/** False when the browser keeps nothing. */
export const keeps = signal(true);
/** A photo that could not be kept. Saving the rest does not make that right. */
let lost = false;
/** Addresses of the photos on the board, by key. */
export const photos = signal<Record<string, string>>({});

const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const isBoard = (x: unknown): x is Board => !!x && typeof x === 'object' && (x as Board).v === 1 && Array.isArray((x as Board).things);

function list(platform: Platform): Entry[] {
  try {
    return JSON.parse(platform.settings.get(LIST) || '[]') as Entry[];
  } catch {
    return [];
  }
}
function setList(platform: Platform, now: Entry[]) {
  saved.value = now;
  platform.settings.set(LIST, JSON.stringify(now));
}

function show(now: Board, platform: Platform) {
  Object.values(photos.value).forEach((url) => URL.revokeObjectURL(url));
  [board.value, past.value, future.value, photos.value] = [now, [], [], {}];
  platform.settings.set(OPEN, now.id);
  for (const t of now.things) if (t.picture) void see(platform, t.picture);
}
async function see(platform: Platform, picture: string) {
  const kept = await platform.shelf.get(picture).catch(() => undefined) as { type: string; bytes: ArrayBuffer } | undefined;
  if (kept?.bytes) photos.value = { ...photos.value, [picture]: URL.createObjectURL(new Blob([kept.bytes], { type: kept.type })) };
}

let opening: Promise<void> | null = null;
/** Opens the board that was open last, once. */
export const ready = (platform: Platform) => (opening ??= (async () => {
  saved.value = list(platform);
  await open(platform, platform.settings.get(OPEN) || '');
})());
export async function open(platform: Platform, id: string) {
  const found = id ? await platform.shelf.get(key(id)).catch(() => { keeps.value = false; return undefined; }) : undefined;
  show(isBoard(found) ? found : empty(newId()), platform);
}
export const fresh = (platform: Platform) => { if (board.value?.things.length) show(empty(newId()), platform); };

const MOST = 100;
/** Every change goes through here: it can be undone, and it is kept. */
export function commit(platform: Platform, next: Board, how: 'do' | 'undo' | 'redo' = 'do') {
  const old = board.value!;
  if (next === old) return;
  if (how === 'do') [past.value, future.value] = [[...past.value, old].slice(-MOST), []];
  if (how === 'undo') [past.value, future.value] = [past.value.slice(0, -1), [old, ...future.value]];
  if (how === 'redo') [past.value, future.value] = [[...past.value, old], future.value.slice(1)];
  const now = { ...next, at: Date.now() };
  board.value = now;
  const others = saved.value.filter((e) => e.id !== now.id);
  setList(platform, now.things.length ? [{ id: now.id, title: titleOf(now), at: now.at }, ...others] : others);
  platform.shelf.put(key(now.id), now).then(() => (keeps.value = !lost), () => (keeps.value = false));
}
export async function keepPhoto(platform: Platform, photo: Blob): Promise<string> {
  const name = `board-photo:${board.value!.id}:${newId()}`;
  photos.value = { ...photos.value, [name]: URL.createObjectURL(photo) };
  // Plain bytes: Safari cannot keep whole files in its database in every mode.
  const bytes = await photo.arrayBuffer();
  await platform.shelf.put(name, { type: photo.type, bytes }).catch(() => { lost = true; keeps.value = false; });
  return name;
}
/** Deletes the open board with its photos, and opens the one used before it. */
export async function drop(platform: Platform) {
  const { id } = board.value!, others = saved.value.filter((e) => e.id !== id);
  setList(platform, others);
  await Promise.all([platform.shelf.drop(key(id)), platform.shelf.drop(`board-photo:${id}:`)]).catch(() => {});
  await open(platform, others[0]?.id ?? '');
}
