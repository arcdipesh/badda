import type { EngineAdapter } from '@badda/core';

type Reply = { id: number; pixels?: Uint8ClampedArray<ArrayBuffer>; width?: number; height?: number; error?: string };

/** libheif opens iPhone photos on phones and computers that cannot. Its files sit apart in /heic/ (see docs/CREDITS.md). */
export const libheifOpener: EngineAdapter<'heic'> = {
  slot: 'heic',
  info: { id: 'libheif', version: '1.23.7', name: 'libheif', licence: 'LGPL-3.0', downloadBytes: 600_000 },
  supports: () => typeof WebAssembly !== 'undefined',
  load: async () => {
    const worker = new Worker(new URL('heic/worker.js', document.baseURI));
    const waiting = new Map<number, { resolve: (image: ImageData) => void; reject: (e: Error) => void }>();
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
      if (data.pixels) job?.resolve(new ImageData(data.pixels, data.width!, data.height!));
      else job?.reject(new Error(data.error));
    };
    worker.onerror = (e) => failAll(new Error(e.message || 'the worker could not start'));
    return {
      async run({ file }) {
        const bytes = new Uint8Array(await file.arrayBuffer());
        if (broken) throw broken;
        return new Promise<ImageData>((resolve, reject) => {
          const id = next++;
          waiting.set(id, { resolve, reject });
          worker.postMessage({ id, bytes }, [bytes.buffer]);
        });
      },
      dispose: () => {
        failAll(new Error('the engine was closed'));
        worker.terminate();
      },
    };
  },
};
