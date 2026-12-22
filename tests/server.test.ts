import { describe, expect, it } from 'vitest';
import { fingerprint, openSealed, sealFile, secretWord } from '@badda/core';
import { LIMITS, handle, memoryStore, type Store } from '../packages/server/src/api';
import { kindOf, readLink, safeName } from '../tools/share/links';

const SITE = 'https://badda.org';
const DAY = 86_400_000;
function site(start = Date.UTC(2026, 11, 22)) {
  let now = start;
  const store = memoryStore(() => now);
  const ask = (method: string, path: string, { body, headers = {}, origin = SITE }: { body?: BodyInit; headers?: Record<string, string>; origin?: string | null } = {}) =>
    handle(new Request(`${SITE}/api${path}`, { method, body, headers: { ...headers, ...(origin && { Origin: origin }) } }), store, now);
  return { store, ask, wait: (ms: number) => (now += ms) };
}
const problem = async (answer: Response) => [answer.status, ((await answer.json()) as { problem: string }).problem];

describe('the lock', () => {
  it('opens with its key, and keeps the name', async () => {
    const file = crypto.getRandomValues(new Uint8Array(5000));
    const { sealed, key } = await sealFile('मेरो फोटो.jpg', file);
    const opened = await openSealed(sealed, key);
    expect(opened.name).toBe('मेरो फोटो.jpg');
    expect(opened.file).toEqual(file);
    // Neither the name nor the content shows from outside.
    expect(new TextDecoder().decode(sealed)).not.toContain('jpg');
  });
  it('stays shut with another key, or when one bit changed', async () => {
    const { sealed, key } = await sealFile('a.pdf', new Uint8Array(100));
    await expect(openSealed(sealed, secretWord())).rejects.toThrow();
    for (const at of [0, 5, 20, sealed.length - 1]) {
      const changed = sealed.slice();
      changed[at]! ^= 1;
      await expect(openSealed(changed, key)).rejects.toThrow();
    }
  });
  it('never uses the same key or start twice', async () => {
    const [a, b] = await Promise.all([sealFile('a', new Uint8Array(10)), sealFile('a', new Uint8Array(10))]);
    expect(a.key).not.toBe(b.key);
    expect(a.sealed).not.toEqual(b.sealed);
  });
});

describe('share links', () => {
  const put = async (s: ReturnType<typeof site>, days = 1, body: Uint8Array<ArrayBuffer> = new Uint8Array([1, 2, 3])) => {
    const owner = secretWord();
    const answer = await s.ask('POST', `/share?days=${days}`, { body, headers: { 'X-Badda-Owner': await fingerprint(owner) } });
    return { answer, owner, ...(answer.ok ? (await answer.json()) as { id: string; until: number } : { id: '', until: 0 }) };
  };
  it('gives back the same bytes until the time is up', async () => {
    const s = site();
    const { id, until } = await put(s, 3);
    expect(until).toBe(Date.UTC(2026, 11, 25));
    s.wait(3 * DAY - 1000);
    const got = await s.ask('GET', `/share/${id}`, { origin: null });
    expect(new Uint8Array(await got.arrayBuffer())).toEqual(new Uint8Array([1, 2, 3]));
    expect(got.headers.get('Content-Type')).toBe('application/octet-stream');
    expect(got.headers.get('X-Content-Type-Options')).toBe('nosniff');
    s.wait(1000);
    expect(await problem(await s.ask('GET', `/share/${id}`))).toEqual([404, 'gone']);
  });
  it('checks the time itself, in case the store is slow to clean up', async () => {
    const s = site();
    const { id } = await put(s);
    const late: Store = { ...s.store, get: async () => ({ value: new ArrayBuffer(3), note: { until: 5, owner: '' } }) };
    expect((await handle(new Request(`${SITE}/api/share/${id}`), late, 6)).status).toBe(404);
  });
  it('can be stopped only by the phone that made it', async () => {
    const s = site();
    const { id, owner } = await put(s);
    expect(await problem(await s.ask('DELETE', `/share/${id}`, { headers: { 'X-Badda-Owner': secretWord() } }))).toEqual([403, 'not-yours']);
    expect(await problem(await s.ask('DELETE', `/share/${id}`))).toEqual([403, 'not-yours']);
    expect((await s.ask('DELETE', `/share/${id}`, { headers: { 'X-Badda-Owner': owner } })).status).toBe(204);
    expect((await s.ask('GET', `/share/${id}`)).status).toBe(404);
    // Pressing twice is fine.
    expect((await s.ask('DELETE', `/share/${id}`, { headers: { 'X-Badda-Owner': owner } })).status).toBe(204);
  });
  it('refuses what it should', async () => {
    const s = site();
    const headers = { 'X-Badda-Owner': await fingerprint('x') };
    const body = new Uint8Array(3);
    expect(await problem((await put(s, 30)).answer)).toEqual([400, 'bad-request']);
    expect(await problem(await s.ask('POST', '/share?days=1', { body }))).toEqual([400, 'bad-request']);
    expect(await problem(await s.ask('POST', '/share?days=1', { headers }))).toEqual([400, 'bad-request']);
    expect(await problem(await s.ask('POST', '/share?days=1', { headers, body, origin: 'https://evil.example' }))).toEqual([403, 'not-from-here']);
    expect(await problem(await s.ask('POST', '/share?days=1', { headers, body, origin: null }))).toEqual([403, 'not-from-here']);
    expect(await problem((await put(s, 1, new Uint8Array(LIMITS.fileBytes + LIMITS.extraBytes + 1))).answer)).toEqual([413, 'too-big']);
    expect((await put(s, 1, new Uint8Array(LIMITS.fileBytes + LIMITS.extraBytes))).answer.status).toBe(201);
    for (const path of ['/share/short', '/share/../feedback', `/share/${'a'.repeat(22)}/x`, '/share', '/nothing', '/']) expect((await s.ask('GET', path)).status, path).toBeGreaterThanOrEqual(400);
  });
  it('says when it is off, or the free limits are used up', async () => {
    const ask = (store?: Store) => handle(new Request(`${SITE}/api/share/${'a'.repeat(22)}`), store);
    expect(await problem(await ask())).toEqual([503, 'off']);
    expect(await problem(await ask({ ...memoryStore(), get: () => Promise.reject(new Error('KV limit')) }))).toEqual([503, 'busy']);
  });
});

describe('feedback', () => {
  it('keeps the known fields, cut to size, and nothing else', async () => {
    const s = site();
    const kept: [string, string, { seconds: number; note: unknown }][] = [];
    const store: Store = { ...s.store, put: async (key, value, options) => void kept.push([key, value as string, options]) };
    const send = (body: string) => handle(new Request(`${SITE}/api/feedback`, { method: 'POST', body, headers: { Origin: SITE } }), store, Date.UTC(2026, 11, 22));
    expect((await send(JSON.stringify({ said: 'फोटो झार', wanted: 'photo', note: 'क'.repeat(900), email: 'a@b.c', lang: 7 }))).status).toBe(204);
    const [key, value, { seconds, note }] = kept[0]!;
    expect(key).toMatch(/^feedback\/2026-12-22\/[\w-]{22}$/);
    expect(JSON.parse(value)).toEqual({ said: 'फोटो झार', wanted: 'photo', note: 'क'.repeat(160) });
    expect(note).toEqual(JSON.parse(value));
    expect(seconds).toBe(180 * 86_400);
    for (const bad of ['', 'x', 'null', '[]', '{}', '{"said":"  "}', '{"wanted":"photo"}']) expect((await send(bad)).status, bad).toBe(400);
    expect((await send(JSON.stringify({ said: 'a'.repeat(5000) }))).status).toBe(413);
  });
});

describe('names and links', () => {
  it('lets through documents and pictures only', () => {
    expect(kindOf('a.PDF')).toBe('application/pdf');
    for (const name of ['a.exe', 'a.html', 'a.svg', 'a.js', 'a.apk', 'a.docm', 'a.zip', 'pdf', 'a.pdf.exe']) expect(kindOf(name), name).toBeUndefined();
  });
  it('cleans names', () => {
    expect(safeName('../../etc/passwd.txt')).toBe('passwd.txt');
    expect(safeName('photo\u202Egpj.exe')).toBe('photogpj.exe');
    expect(safeName('C:\\x\\नागरिकता.pdf')).toBe('नागरिकता.pdf');
    expect(safeName('\n')).toBe('file');
  });
  it('reads only whole links', () => {
    expect(readLink(`${'a'.repeat(22)}.${'b'.repeat(43)}`)).toEqual({ id: 'a'.repeat(22), key: 'b'.repeat(43) });
    expect(readLink(`${'a'.repeat(22)}.${'b'.repeat(42)}`)).toBeNull();
  });
});
