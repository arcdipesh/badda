import type { EngineAdapter } from '@badda/core';

type Reply = { id: number; type: string; bytes?: ArrayBuffer; error?: string };

/** MozJPEG and libwebp through jSquash, in a worker so a big photo never freezes the screen. */
export const jsquashCodec: EngineAdapter<'image-codec'> = {
  slot: 'image-codec',
  info: { id: 'jsquash', version: '1', name: 'jSquash', licence: 'Apache-2.0', downloadBytes: 600_000 },
  supports: (device) => typeof WebAssembly !== 'undefined' && (device.memoryGB ?? 4) >= 2,
  load: async () => {
    const worker = new Worker(new URL('./jsquash.worker.ts', import.meta.url), { type: 'module' });
    const waiting = new Map<number, { resolve: (b: Blob) => void; reject: (e: Error) => void }>();
    let next = 0;
    let broken: Error | undefined;
    const failAll = (error: Error) => {
      broken = error;
      for (const w of waiting.values()) w.reject(error);
      waiting.clear();
    };
    worker.onmessage = ({ data }: MessageEvent<Reply>) => {
      const job = waiting.get(data.id);
      waiting.delete(data.id);
      if (data.bytes) job?.resolve(new Blob([data.bytes], { type: data.type }));
      else job?.reject(new Error(data.error));
    };
    worker.onerror = (e) => failAll(new Error(e.message || 'the worker could not start'));
    return {
      run: ({ image, format, quality }) =>
        new Promise<Blob>((resolve, reject) => {
          if (broken) return reject(broken);
          if (format === 'image/png') return reject(new Error('PNG is left to the browser'));
          const id = next++;
          waiting.set(id, { resolve, reject });
          worker.postMessage({ id, image, format, quality });
        }),
      dispose: () => {
        failAll(new Error('the engine was closed'));
        worker.terminate();
      },
    };
  },
};
