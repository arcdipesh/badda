import type { EngineAdapter } from '@badda/core';

type Reply = { id: number; bytes?: ArrayBuffer; error?: string };

/** MozJPEG through jSquash, in a worker so a big photo never freezes the screen. */
export const mozjpegCodec: EngineAdapter<'image-codec'> = {
  slot: 'image-codec',
  info: { id: 'mozjpeg', version: '1.6.0', name: 'MozJPEG', licence: 'Apache-2.0', downloadBytes: 260_000 },
  supports: (device) => typeof WebAssembly !== 'undefined' && (device.memoryGB ?? 4) >= 2,
  load: async () => {
    const worker = new Worker(new URL('./mozjpeg.worker.ts', import.meta.url), { type: 'module' });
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
      if (data.bytes) job?.resolve(new Blob([data.bytes], { type: 'image/jpeg' }));
      else job?.reject(new Error(data.error));
    };
    worker.onerror = (e) => failAll(new Error(e.message || 'the worker could not start'));
    return {
      run: ({ image, quality }) =>
        new Promise<Blob>((resolve, reject) => {
          if (broken) return reject(broken);
          const id = next++;
          waiting.set(id, { resolve, reject });
          worker.postMessage({ id, image, quality });
        }),
      dispose: () => {
        failAll(new Error('the engine was closed'));
        worker.terminate();
      },
    };
  },
};
