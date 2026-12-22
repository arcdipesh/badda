import { signal } from '@preact/signals';
import { SYNCED, lockLists, newCode, newDevice, openLists, placeOf, settle, type Lists, type Snapshot } from '@badda/core';
import * as app from './state';

/** Keeps history, saved papers, spelling choices and language the same on someone's devices. Off until they switch it on. */
interface Kept { code: string; device: string; base: Snapshot; at: number }
const KEY = 'sync', LATER = 10 * 60_000;
const { platform } = app;

function load(): Kept | null {
  try {
    return JSON.parse(platform.settings.get(KEY) || 'null') as Kept | null;
  } catch {
    return null;
  }
}
export const kept = signal<Kept | null>(load());
export const busy = signal(false);
function save(now: Kept | null) {
  kept.value = now;
  platform.settings.set(KEY, now ? JSON.stringify(now) : '');
}

const read = (): Lists => Object.fromEntries(Object.keys(SYNCED).map((key) => [key, platform.settings.get(key) ?? '']));
function apply(lists: Lists) {
  for (const [key, text] of Object.entries(lists)) {
    if (text === (platform.settings.get(key) ?? '')) continue;
    if (key === 'recent') app.setRecent(text.split('\n').filter(Boolean));
    else if (key === 'lang') app.lang.value = text === 'ne' ? 'ne' : 'en';
    else platform.settings.set(key, text);
  }
}

export type Outcome = 'done' | 'none' | 'ended' | 'offline' | 'failed';
/** Runs one thing at a time, and turns every way it can go wrong into a word. */
async function once(work: () => Promise<Outcome>): Promise<Outcome> {
  if (busy.value) return 'done';
  busy.value = true;
  try {
    return await work();
  } catch {
    return platform.capabilities().has('online') ? 'failed' : 'offline';
  } finally {
    busy.value = false;
  }
}

async function round(now: Kept): Promise<Outcome> {
  const path = `/sync/${await placeOf(now.code)}`, answer = await platform.server!.send(path);
  if (answer.status === 410) { save(null); return 'ended'; }
  if (!answer.ok && answer.status !== 404) return 'failed';
  const theirs = answer.ok ? await openLists(now.code, new Uint8Array(await answer.arrayBuffer())) : null;
  // Nothing may wait between reading the lists here and writing them, or a change made meanwhile would be lost.
  const open = app.path.value.startsWith('/t/') ? `${app.path.value.split('/')[2]}.` : null;
  const next = settle(now.device, read(), now.base, theirs, (key) => open !== null && key.startsWith(open));
  apply(next.lists);
  if (next.send) {
    const sent = await platform.server!.send(path, { method: 'PUT', body: await lockLists(now.code, next.send) as BodyInit });
    if (sent.status === 410) { save(null); return 'ended'; }
    if (!sent.ok) return 'failed';
  }
  // Switched off in the meantime stays off.
  if (kept.value?.code === now.code) save({ ...now, base: next.base, at: Date.now() });
  return 'done';
}

export const syncNow = () => once(async () => (kept.value ? round(kept.value) : 'done'));
export const start = () => once(async () => {
  save({ code: newCode(), device: newDevice(), base: { seen: {}, lists: {} }, at: 0 });
  return round(kept.value!);
}).then((how) => { if (how !== 'done') save(null); return how; });
/** Takes on the lists behind a code from another device. */
export const join = (code: string) => once(async () => {
  const answer = await platform.server!.send(`/sync/${await placeOf(code)}`);
  if (answer.status === 404) return 'none';
  if (answer.status === 410) return 'ended';
  if (!answer.ok) return 'failed';
  // The other device's language wins; everything else is put together.
  save({ code, device: newDevice(), base: { seen: {}, lists: { lang: read().lang! } }, at: 0 });
  return round(kept.value!);
});
export const leave = () => save(null);
/** Deletes the locked copy. Every device keeps what it has and stops sending. */
export const end = () => once(async () => {
  const answer = await platform.server!.send(`/sync/${await placeOf(kept.value!.code)}`, { method: 'DELETE' });
  if (!answer.ok) return 'failed';
  save(null);
  return 'done';
});

/** When Badda opens, when it is left with something new to send, and when someone comes back after a while. */
export function keepInStep() {
  if (!platform.server) return;
  if (kept.value) void syncNow();
  document.addEventListener('visibilitychange', () => {
    const now = kept.value;
    if (!now) return;
    const mine = read(), news = Object.keys(SYNCED).some((key) => mine[key] !== (now.base.lists[key] ?? ''));
    if (document.hidden ? news : Date.now() - now.at > LATER) void syncNow();
  });
}
