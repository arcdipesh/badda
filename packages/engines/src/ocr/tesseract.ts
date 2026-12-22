import type { EngineAdapter, OcrLanguage } from '@badda/core';
import type { Worker as TesseractWorker } from 'tesseract.js';

/** Tesseract with its Nepali and English models, all served from Badda's own site. */
export const tesseractOcr: EngineAdapter<'ocr'> = {
  slot: 'ocr',
  info: { id: 'tesseract', version: '7.0.0', name: 'Tesseract', licence: 'Apache-2.0', downloadBytes: 8_600_000 },
  supports: () => typeof WebAssembly !== 'undefined',
  load: async () => {
    const [{ createWorker }, { default: workerPath }, { default: corePath }] = await Promise.all([
      import('tesseract.js'),
      import('tesseract.js/dist/worker.min.js?url'),
      import('tesseract.js-core/tesseract-core-simd-lstm.wasm.js?url'),
    ]);
    // The language files sit in /ocr/ under fixed names (see apps/web/vite.config.ts).
    const full = (path: string) => new URL(path, document.baseURI).href;
    let ready: { key: string; worker: TesseractWorker } | undefined;
    let progress: ((done: number) => void) | undefined;

    async function workerFor(languages: OcrLanguage[]): Promise<TesseractWorker> {
      const key = languages.join('+');
      if (ready?.key === key) return ready.worker;
      await ready?.worker.terminate();
      ready = undefined;
      const worker = await createWorker(languages, 1, {
        workerPath: full(workerPath), corePath: full(corePath), langPath: full('ocr'), workerBlobURL: false, cacheMethod: 'none',
        logger: ({ status, progress: done }) => status === 'recognizing text' && progress?.(done),
      });
      ready = { key, worker };
      return worker;
    }

    return {
      async run({ image, languages, onProgress }) {
        progress = onProgress;
        const { data } = await (await workerFor(languages)).recognize(image);
        return { text: data.text.trim(), confidence: data.confidence };
      },
      dispose: () => void ready?.worker.terminate(),
    };
  },
};
