import { describe, expect, it } from 'vitest';
import { joinLists, lockLists, newCode, openLists, placeOf, readCode, settle, showCode, type Lists, type Snapshot } from '@badda/core';
import { LIMITS, handle, memoryStore } from '../packages/server/src/api';

const empty: Snapshot = { seen: {}, lists: {} };
const recent = (l: Lists) => (l.recent ?? '').split('\n').filter(Boolean);
/** A device, and one shared copy with a server that may answer with something old. */
class Device {
  base = empty;
  lists: Lists = { recent: '', lang: 'en', 'papers.saved': '[]', 'typing.choices': '{}' };
  constructor(readonly name: string) {}
  add(what: string) { this.lists = { ...this.lists, recent: [what, ...recent(this.lists).filter((r) => r !== what)].join('\n') }; }
  drop(what: string) { this.lists = { ...this.lists, recent: recent(this.lists).filter((r) => r !== what).join('\n') }; }
  meet(kept: Snapshot | null, busy?: (k: string) => boolean): Snapshot | null {
    const r = settle(this.name, this.lists, this.base, kept, busy);
    [this.lists, this.base] = [r.lists, r.base];
    return r.send ?? kept;
  }
}

describe('codes', () => {
  it('are 125 random bits that survive being typed', () => {
    const code = newCode();
    expect(code).toMatch(/^[0-9A-HJKMNP-TV-Z]{25}$/);
    expect(newCode()).not.toBe(code);
    expect(readCode(` ${showCode(code).toLowerCase()} `)).toBe(code);
    expect(readCode(`https://badda.org/#/sync/${code}`)).toBe(code);
    expect(readCode('o1234-i1234-l1234-01234-01234')).toBe('0123411234112340123401234');
    expect([readCode(''), readCode(code.slice(1)), readCode('U'.repeat(25))]).toEqual([null, null, null]);
  });
  it('lock the lists, and the server learns neither code nor key', async () => {
    const [code, other] = [newCode(), newCode()], snapshot = { seen: { a: 1 }, lists: { recent: 'गोप्य कुरा' } };
    const sealed = await lockLists(code, snapshot), place = await placeOf(code);
    expect(await openLists(code, sealed)).toEqual(snapshot);
    await expect(openLists(other, sealed)).rejects.toThrow();
    await expect(openLists(place, sealed)).rejects.toThrow();
    expect(new TextDecoder().decode(sealed)).not.toContain('गोप्य');
    expect(place).toMatch(/^[\w-]{22}$/);
    expect(await placeOf(other)).not.toBe(place);
  });
});

describe('keeping lists the same', () => {
  it('adds and removes on both sides', () => {
    const [phone, laptop] = [new Device('p'), new Device('l')];
    phone.add('one'); phone.add('two');
    let kept = phone.meet(null);
    laptop.add('three');
    kept = laptop.meet(kept);
    expect(recent(laptop.lists).sort()).toEqual(['one', 'three', 'two']);
    laptop.drop('one');
    kept = laptop.meet(kept);
    phone.add('four');
    kept = phone.meet(kept);
    expect(recent(phone.lists).sort()).toEqual(['four', 'three', 'two']);
    kept = laptop.meet(kept);
    expect(recent(laptop.lists).sort()).toEqual(['four', 'three', 'two']);
    // Nothing new: nothing is sent, by either.
    expect([settle('p', phone.lists, phone.base, kept).send, settle('l', laptop.lists, laptop.base, kept).send]).toEqual([null, null]);
    // Asking an old request again only moves it up, and that travels too.
    phone.add(recent(phone.lists)[2]!);
    kept = phone.meet(kept);
    kept = laptop.meet(kept);
    expect(laptop.lists.recent).toBe(phone.lists.recent);
    expect(settle('p', phone.lists, phone.base, kept).send).toBeNull();
  });
  it('knows papers by their id and spellings by their word', () => {
    const paper = (id: string, title = id) => ({ id, title });
    const papers = (...p: object[]) => JSON.stringify(p);
    expect(JSON.parse(joinLists('papers.saved', papers(paper('a'), paper('b')), papers(paper('a')), papers(paper('c'), paper('a'), paper('b'))))).toEqual([paper('a'), paper('c')]);
    expect(JSON.parse(joinLists('typing.choices', '{"ma":"मा"}', '{"ma":"म"}', '{"ma":"मा","ko":"को"}'))).toEqual({ ma: 'म', ko: 'को' });
    expect(joinLists('typing.choices', undefined, '{"constructor":"क","__proto__":"ख"}', '{}')).toBe('{"constructor":"क","__proto__":"ख"}');
    expect(joinLists('papers.saved', '[]', '[{"id":"a"}]', '[{"no":"id"},null,5]')).toBe('[{"id":"a"}]');
  });
  it('keeps to the size of each list, dropping the oldest', () => {
    const lines = (from: number, n: number) => Array.from({ length: n }, (_, i) => `r${from + i}`).join('\n');
    expect(joinLists('recent', '', lines(0, 15), lines(50, 15)).split('\n')).toHaveLength(20);
  });
  it('waits with a list that is open in a tool, and loses nothing', () => {
    const [phone, laptop] = [new Device('p'), new Device('l')], busy = (k: string) => k.startsWith('recent');
    phone.add('one');
    let kept = phone.meet(laptop.meet(phone.meet(null)));
    laptop.add('from laptop'); kept = laptop.meet(kept);
    phone.add('from phone');
    kept = phone.meet(kept, busy);
    expect(recent(phone.lists)).toEqual(['from phone', 'one']);
    kept = phone.meet(kept);
    expect(recent(phone.lists).sort()).toEqual(['from laptop', 'from phone', 'one']);
    laptop.meet(kept);
    expect(recent(laptop.lists).sort()).toEqual(['from laptop', 'from phone', 'one']);
  });
  it('never loses an addition in 3,000 random histories, even when writes cross and old copies come back', () => {
    let seed = 7;
    const roll = (n: number) => { seed = (Math.imul(seed, 1103515245) + 12345) >>> 0; return (seed >>> 8) % n; };
    for (let h = 0; h < 3000; h++) {
      const devices = [new Device('a'), new Device('b'), new Device('c')], copies: (Snapshot | null)[] = [null], dropped = new Set<string>(), added = new Set<string>();
      for (let step = 0; step < 14; step++) {
        const d = devices[roll(3)]!, what = `x${roll(7)}`, move = roll(5);
        if (move === 0 && !added.has(what)) { d.add(what); added.add(what); }
        else if (move === 1 && recent(d.lists).length) { const gone = recent(d.lists)[roll(recent(d.lists).length)]!; d.drop(gone); dropped.add(gone); }
        // Reads may be stale: one of the last three copies. The write always lands on top.
        else copies.push(d.meet(copies.at(-1 - roll(Math.min(3, copies.length)))!));
      }
      // In the end everyone meets, twice, with fresh copies.
      for (let round = 0; round < 3; round++) for (const d of devices) copies.push(d.meet(copies.at(-1)!));
      if (devices.some((d) => settle(d.name, d.lists, d.base, copies.at(-1)!).send)) throw new Error(`history ${h} never comes to rest`);
      const ends = devices.map((d) => recent(d.lists).sort().join());
      expect(new Set(ends).size).toBe(1);
      for (const what of added) if (!dropped.has(what) && !ends[0]!.split(',').includes(what)) throw new Error(`history ${h} lost ${what}`);
    }
  });
});

describe('the server', () => {
  const site = () => {
    let now = Date.UTC(2026, 11, 22);
    const store = memoryStore(() => now);
    const ask = (method: string, id: string, body?: BodyInit, origin = 'https://badda.org') => handle(new Request(`https://badda.org/api/sync/${id}`, { method, body, headers: { Origin: origin } }), store, now);
    return { ask, wait: (days: number) => (now += days * 86_400_000) };
  };
  it('keeps locked lists for 180 days after the last change', async () => {
    const s = site(), id = await placeOf(newCode());
    expect((await s.ask('GET', id)).status).toBe(404);
    expect((await s.ask('PUT', id, new Uint8Array([1, 2]))).status).toBe(200);
    s.wait(170);
    expect((await s.ask('PUT', id, new Uint8Array([3]))).status).toBe(200);
    s.wait(170);
    expect([...new Uint8Array(await (await s.ask('GET', id)).arrayBuffer())]).toEqual([3]);
    s.wait(11);
    expect((await s.ask('GET', id)).status).toBe(404);
  });
  it('stays ended, so that a device that was off cannot bring the lists back', async () => {
    const s = site(), id = await placeOf(newCode());
    await s.ask('PUT', id, new Uint8Array([1]));
    expect((await s.ask('DELETE', id)).status).toBe(204);
    expect([(await s.ask('GET', id)).status, (await s.ask('PUT', id, new Uint8Array([1]))).status]).toEqual([410, 410]);
  });
  it('turns away other sites, odd names and big bodies', async () => {
    const s = site(), id = await placeOf(newCode());
    expect((await s.ask('PUT', id, new Uint8Array([1]), 'https://evil.example')).status).toBe(403);
    expect((await s.ask('PUT', 'short', new Uint8Array([1]))).status).toBe(404);
    expect((await s.ask('PUT', id, new Uint8Array(LIMITS.syncBytes + 1))).status).toBe(413);
    expect((await s.ask('POST', id, new Uint8Array([1]))).status).toBe(405);
  });
});
