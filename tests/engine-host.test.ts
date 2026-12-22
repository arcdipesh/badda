import { describe, expect, it, vi } from 'vitest';
import { EngineError, EngineHost, type EngineAdapter, type EngineConfig } from '@badda/core';
import { adapters, engineConfig } from '@badda/engines';
import { phone } from './helpers';

const dummy = (id: string, over: Partial<EngineAdapter<'intent'>> = {}): EngineAdapter => ({
  slot: 'intent',
  info: { id, version: '1', name: id, licence: 'Apache-2.0', downloadBytes: 0 },
  supports: () => true,
  load: async () => ({ run: async () => [{ toolId: id, score: 1 }] }),
  ...over,
}) as unknown as EngineAdapter;
const image = { slot: 'image-codec', info: { id: 'x', version: '1', name: 'x', licence: '', downloadBytes: 0 }, supports: () => true, load: vi.fn() } as unknown as EngineAdapter;
const sums = { ...image, slot: 'arithmetic', info: { ...image.info, id: 'sum' } } as unknown as EngineAdapter;
const config = (first: string, ...fallback: string[]): EngineConfig =>
  ({ intent: { default: first, fallback }, 'image-codec': { default: 'x', fallback: [] }, arithmetic: { default: 'sum', fallback: [] } });
const input = { tokens: ['a'], tools: [] };

describe('swapping engines', () => {
  it('a config change alone swaps the engine', async () => {
    const both = [dummy('one'), dummy('two'), image, sums];
    expect((await new EngineHost(both, config('one'), phone).run('intent', input)).engine.id).toBe('one');
    expect((await new EngineHost(both, config('two'), phone).run('intent', input)).engine.id).toBe('two');
  });
  it('can be swapped while running', async () => {
    const host = new EngineHost([dummy('one'), dummy('two'), image, sums], config('one'), phone);
    host.use('intent', 'two');
    expect((await host.run('intent', input)).value).toEqual([{ toolId: 'two', score: 1 }]);
  });
  it('falls back when an engine breaks or is not supported, and says which one ran', async () => {
    const broken = dummy('one', { load: async () => { throw new Error('offline'); } });
    const tooBig = dummy('two', { supports: () => false });
    const host = new EngineHost([broken, tooBig, dummy('three'), image, sums], config('one', 'two', 'three'), phone);
    expect((await host.run('intent', input)).engine.id).toBe('three');
  });
  it('never switches silently when there is no fallback', async () => {
    const broken = dummy('one', { load: async () => { throw new Error('offline'); } });
    const host = new EngineHost([broken, dummy('two'), image, sums], config('one'), phone);
    await expect(host.run('intent', input)).rejects.toThrow(EngineError);
    await expect(host.run('intent', input)).rejects.toThrow('one (offline)');
  });
  it('loads an engine once, retries a failed load, and frees it on release', async () => {
    const dispose = vi.fn();
    const load = vi.fn()
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValue({ run: async () => [], dispose });
    const host = new EngineHost([dummy('one', { load }), image, sums], config('one'), phone);
    await expect(host.run('intent', input)).rejects.toThrow();
    await host.run('intent', input);
    await host.run('intent', input);
    expect(load).toHaveBeenCalledTimes(2);
    await host.release(['intent']);
    expect(dispose).toHaveBeenCalledOnce();
  });
  it('rejects a config that names an unknown engine', () => {
    expect(() => new EngineHost([dummy('one'), image, sums], config('nope'), phone)).toThrow('intent/nope');
  });
});

describe('the engines Badda ships', () => {
  it('match engines.config.ts', () => {
    expect(() => new EngineHost(adapters, engineConfig, phone)).not.toThrow();
  });
  it('all state a licence and version', () => {
    for (const { info } of adapters) {
      expect(info.licence, info.id).not.toBe('');
      expect(info.version, info.id).not.toBe('');
    }
  });
});
