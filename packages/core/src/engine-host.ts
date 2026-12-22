import type {
  DeviceInfo, EngineAdapter, EngineConfig, EngineInstance, EngineIO, EngineRunner, EngineSlot, Result,
} from './contracts';

export class EngineError extends Error {
  constructor(readonly slot: EngineSlot, readonly tried: { id: string; reason: string }[]) {
    super(`No engine could run "${slot}": ${tried.map((t) => `${t.id} (${t.reason})`).join(', ') || 'none registered'}`);
    this.name = 'EngineError';
  }
}

/** Picks, loads and runs the engine for each slot. Tools only ever see `run`. */
export class EngineHost implements EngineRunner {
  private readonly loaded = new Map<string, Promise<EngineInstance<EngineSlot>>>();
  private readonly chosen = new Map<EngineSlot, string>();

  constructor(
    private readonly adapters: EngineAdapter[],
    private readonly config: EngineConfig,
    private readonly device: DeviceInfo,
  ) {
    const seen = new Set<string>();
    for (const a of adapters) {
      const key = `${a.slot}/${a.info.id}`;
      if (seen.has(key)) throw new Error(`Engine registered twice: ${key}`);
      seen.add(key);
    }
    for (const [slot, policy] of Object.entries(config)) {
      for (const id of [policy.default, ...policy.fallback]) {
        if (!seen.has(`${slot}/${id}`)) throw new Error(`engines.config names an unknown engine: ${slot}/${id}`);
      }
    }
  }

  list<S extends EngineSlot>(slot: S): EngineAdapter<S>[] {
    return this.adapters.filter((a) => a.slot === slot) as unknown as EngineAdapter<S>[];
  }

  slots(): EngineSlot[] {
    return Object.keys(this.config) as EngineSlot[];
  }

  current(slot: EngineSlot): string {
    return this.chosen.get(slot) ?? this.config[slot].default;
  }

  /** Swap the engine for a slot at run time. */
  use(slot: EngineSlot, id: string): void {
    if (!this.list(slot).some((a) => a.info.id === id)) throw new Error(`Unknown engine: ${slot}/${id}`);
    this.chosen.set(slot, id);
  }

  async run<S extends EngineSlot>(
    slot: S, input: EngineIO[S]['in'], signal?: AbortSignal,
  ): Promise<Result<EngineIO[S]['out']>> {
    const tried: { id: string; reason: string }[] = [];
    // An empty fallback list means "never switch silently" (math and statistics).
    for (const id of new Set([this.current(slot), ...this.config[slot].fallback])) {
      const adapter = this.list(slot).find((a) => a.info.id === id)!;
      if (!adapter.supports(this.device)) {
        tried.push({ id, reason: 'not supported on this device' });
        continue;
      }
      try {
        const engine = await this.load(adapter);
        signal?.throwIfAborted();
        const value = await engine.run(input, signal);
        return { value, engine: { id, version: adapter.info.version, name: adapter.info.name } };
      } catch (error) {
        if (signal?.aborted) throw error;
        tried.push({ id, reason: error instanceof Error ? error.message : String(error) });
      }
    }
    throw new EngineError(slot, tried);
  }

  /** Free memory held by loaded engines, for example when a tool closes. */
  async release(slots: EngineSlot[]): Promise<void> {
    for (const slot of slots) {
      for (const adapter of this.list(slot)) {
        const key = `${slot}/${adapter.info.id}`;
        const engine = this.loaded.get(key);
        this.loaded.delete(key);
        await engine?.then((e) => e.dispose?.()).catch(() => undefined);
      }
    }
  }

  private load<S extends EngineSlot>(adapter: EngineAdapter<S>): Promise<EngineInstance<S>> {
    const key = `${adapter.slot}/${adapter.info.id}`;
    let engine = this.loaded.get(key) as Promise<EngineInstance<S>> | undefined;
    if (!engine) {
      engine = adapter.load();
      this.loaded.set(key, engine as Promise<EngineInstance<EngineSlot>>);
      // A failed download must be retried next time, not remembered.
      engine.catch(() => this.loaded.delete(key));
    }
    return engine;
  }
}
