import type { EngineAdapter } from '@badda/core';

type Reply = { id: number; mask?: Float32Array; side?: number; error?: string };

/** U²-Netp on ONNX Runtime, in a worker. Small enough for phones; finds one main subject. */
export const u2netpCutout: EngineAdapter<'cutout'> = {
  slot: 'cutout',
  info: { id: 'u2netp', version: '1', name: 'U²-Netp', licence: 'Apache-2.0', downloadBytes: 8_400_000 },
  supports: (device) => typeof WebAssembly !== 'undefined' && (device.memoryGB ?? 4) >= 2,
  load: async () => {
    const worker = new Worker(new URL('./u2netp.worker.ts', import.meta.url), { type: 'module' });
    const base = new URL('cutout/', document.baseURI).href;
    const waiting = new Map<number, { resolve: (r: { mask: Float32Array; width: number; height: number }) => void; reject: (e: Error) => void }>();
    let next = 0;
    let broken: Error | undefined;
    const failAll = (error: Error) => {
      broken = error;
      for (const job of waiting.values()) job.reject(error);
      waiting.clear();
    };
    worker.onmessage = ({ data }: MessageEvent<Reply>) => {
      const job = waiting.get(data.id);
      waiting.delete(data.id);
      if (data.mask) job?.resolve({ mask: data.mask, width: data.side!, height: data.side! });
      else job?.reject(new Error(data.error));
    };
    worker.onerror = (e) => failAll(new Error(e.message || 'the worker could not start'));
    return {
      run: ({ image }) => new Promise((resolve, reject) => {
        if (broken) return reject(broken);
        const id = next++;
        waiting.set(id, { resolve, reject });
        worker.postMessage({ id, image, base });
      }),
      dispose: () => {
        failAll(new Error('the engine was closed'));
        worker.terminate();
      },
    };
  },
};
