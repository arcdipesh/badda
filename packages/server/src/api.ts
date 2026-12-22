/**
 * Everything the site does on a server: keep locked files for a while, and take feedback.
 * It runs on Cloudflare (functions/api), in `pnpm preview` and in the tests, always this same code.
 */

/** Keys with a time limit. Cloudflare Workers KV in real life, a Map in tests. */
export interface Store {
  get(key: string): Promise<{ value: ArrayBuffer; note: unknown } | null>;
  put(key: string, value: ArrayBuffer | string, options: { seconds: number; note: unknown }): Promise<void>;
  delete(key: string): Promise<void>;
}

export const LIMITS = {
  /** The free plan holds 1 GB in all, so one file may not take much of it. */
  fileBytes: 10 * 1024 * 1024,
  /** The lock adds a little to the file. */
  extraBytes: 1024,
  days: [1, 3, 7],
  syncBytes: 512 * 1024,
  syncDays: 180,
  feedbackBytes: 4096,
  feedbackDays: 180,
};
const DAY = 86_400;
interface FileNote { until: number; owner: string }

const answer = (status: number, body?: unknown) => new Response(body === undefined ? null : JSON.stringify(body), {
  status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' },
});
const no = (status: number, problem: string) => answer(status, { problem });

export async function handle(request: Request, store: Store | undefined, now = Date.now()): Promise<Response> {
  const url = new URL(request.url);
  const [, , what, id, ...more] = url.pathname.split('/');
  // Only Badda's own pages may write. Another website that tries carries its own address here.
  if (request.method !== 'GET' && request.headers.get('Origin') !== url.origin) return no(403, 'not-from-here');
  if (more.length) return no(404, 'unknown');
  if (!store) return no(503, 'off');
  try {
    if (what === 'share') {
      if (request.method === 'POST' && id === undefined) return await keep(request, url, store, now);
      if (id === undefined || !/^[\w-]{22}$/.test(id)) return no(404, 'gone');
      if (request.method === 'GET') return await give(id, store, now);
      if (request.method === 'DELETE') return await drop(id, request, store);
      return no(405, 'method');
    }
    if (what === 'sync') {
      if (id === undefined || !/^[\w-]{22}$/.test(id)) return no(404, 'none');
      if (request.method === 'GET') return await lists(id, store, now);
      if (request.method === 'PUT') return await keepLists(id, request, store, now);
      if (request.method === 'DELETE') return await endLists(id, store, now);
      return no(405, 'method');
    }
    if (what === 'feedback' && id === undefined) return request.method === 'POST' ? await hear(request, store, now) : no(405, 'method');
    return no(404, 'unknown');
  } catch {
    // The store refuses when the day's writes or the space are used up.
    return no(503, 'busy');
  }
}

/** Reads a body, and stops early when it is longer than `most`. */
async function readUpTo(request: Request, most: number): Promise<Uint8Array | null> {
  if (Number(request.headers.get('Content-Length') ?? 0) > most) return null;
  const reader = request.body?.getReader();
  const parts: Uint8Array[] = [];
  let size = 0;
  for (let part = await reader?.read(); part && !part.done; part = await reader!.read()) {
    size += part.value.length;
    if (size > most) {
      await reader!.cancel();
      return null;
    }
    parts.push(part.value);
  }
  const whole = new Uint8Array(size);
  let at = 0;
  for (const part of parts) {
    whole.set(part, at);
    at += part.length;
  }
  return whole;
}

/* ---- share links: the server only ever sees locked bytes ---- */

async function keep(request: Request, url: URL, store: Store, now: number): Promise<Response> {
  const days = Number(url.searchParams.get('days'));
  const owner = request.headers.get('X-Badda-Owner') ?? '';
  if (!LIMITS.days.includes(days) || !/^[\w-]{43}$/.test(owner)) return no(400, 'bad-request');
  const bytes = await readUpTo(request, LIMITS.fileBytes + LIMITS.extraBytes);
  if (!bytes) return no(413, 'too-big');
  if (!bytes.length) return no(400, 'bad-request');
  const id = randomName();
  const until = now + days * DAY * 1000;
  const note: FileNote = { until, owner };
  await store.put(`share/${id}`, bytes.buffer as ArrayBuffer, { seconds: days * DAY, note });
  return answer(201, { id, until });
}

async function give(id: string, store: Store, now: number): Promise<Response> {
  const found = await store.get(`share/${id}`);
  if (!found || (found.note as FileNote).until <= now) return no(404, 'gone');
  return new Response(found.value, {
    // Never a page, a picture or a script: only bytes that Badda itself can open.
    headers: {
      'Content-Type': 'application/octet-stream', 'Content-Disposition': 'attachment', 'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff', 'X-Badda-Until': String((found.note as FileNote).until),
    },
  });
}

/** Only the phone that made the link knows the word whose fingerprint was kept with it. */
async function drop(id: string, request: Request, store: Store): Promise<Response> {
  const found = await store.get(`share/${id}`);
  if (!found) return answer(204);
  if (await fingerprint(request.headers.get('X-Badda-Owner') ?? '') !== (found.note as FileNote).owner) return no(403, 'not-yours');
  await store.delete(`share/${id}`);
  return answer(204);
}

/* ---- the same lists on all of someone's devices: locked bytes under a name that only their code gives ---- */

interface ListNote { until: number; /** Switched off for every device. */ ended?: boolean }
async function lists(id: string, store: Store, now: number): Promise<Response> {
  const found = await store.get(`sync/${id}`), note = found?.note as ListNote | undefined;
  if (!found || note!.until <= now) return no(404, 'none');
  if (note!.ended) return no(410, 'ended');
  return new Response(found.value, { headers: { 'Content-Type': 'application/octet-stream', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'X-Badda-Until': String(note!.until) } });
}
async function keepLists(id: string, request: Request, store: Store, now: number): Promise<Response> {
  const bytes = await readUpTo(request, LIMITS.syncBytes);
  if (!bytes) return no(413, 'too-big');
  if (!bytes.length) return no(400, 'bad-request');
  if (((await store.get(`sync/${id}`))?.note as ListNote | undefined)?.ended) return no(410, 'ended');
  const until = now + LIMITS.syncDays * DAY * 1000;
  await store.put(`sync/${id}`, bytes.buffer as ArrayBuffer, { seconds: LIMITS.syncDays * DAY, note: { until } satisfies ListNote });
  return answer(200, { until });
}
/** Leaves a mark in place of the lists, so that a device that was off does not bring them back. */
async function endLists(id: string, store: Store, now: number): Promise<Response> {
  await store.put(`sync/${id}`, '-', { seconds: LIMITS.syncDays * DAY, note: { until: now + LIMITS.syncDays * DAY * 1000, ended: true } satisfies ListNote });
  return answer(204);
}

/* ---- feedback ---- */

const SHORT = 160;
async function hear(request: Request, store: Store, now: number): Promise<Response> {
  const bytes = await readUpTo(request, LIMITS.feedbackBytes);
  if (!bytes) return no(413, 'too-big');
  let sent: Record<string, unknown>;
  try {
    sent = JSON.parse(new TextDecoder().decode(bytes)) as Record<string, unknown>;
  } catch {
    return no(400, 'bad-request');
  }
  // Only these fields are kept, so nothing else can slip in with a later version of the app.
  const kept: Record<string, string> = {};
  for (const field of ['said', 'wanted', 'opened', 'note', 'lang', 'version']) {
    const value = sent?.[field];
    if (typeof value === 'string' && value.trim()) kept[field] = [...value.trim()].slice(0, SHORT).join('');
  }
  if (!kept.said && !kept.note) return no(400, 'bad-request');
  const day = new Date(now).toISOString().slice(0, 10);
  // The note lets a list of keys show everything at once; KV allows it 1024 bytes.
  const note = new TextEncoder().encode(JSON.stringify(kept)).length <= 1000 ? kept : { said: kept.said ?? '', more: 'open the value' };
  await store.put(`feedback/${day}/${randomName()}`, JSON.stringify(kept), { seconds: LIMITS.feedbackDays * DAY, note });
  return answer(204);
}

/* ---- small things ---- */

const plainText = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const randomName = () => plainText(crypto.getRandomValues(new Uint8Array(16)));
const fingerprint = async (text: string) => plainText(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))));

/** For the preview and the tests. */
export function memoryStore(clock = Date.now): Store {
  const kept = new Map<string, { value: ArrayBuffer; note: unknown; until: number }>();
  return {
    async get(key) {
      const found = kept.get(key);
      return found && found.until > clock() ? found : null;
    },
    async put(key, value, { seconds, note }) {
      const bytes = typeof value === 'string' ? new TextEncoder().encode(value).buffer as ArrayBuffer : value;
      kept.set(key, { value: bytes, note, until: clock() + seconds * 1000 });
    },
    async delete(key) {
      kept.delete(key);
    },
  };
}
