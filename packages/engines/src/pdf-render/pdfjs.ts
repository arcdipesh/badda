import type { EngineAdapter } from '@badda/core';
import type { PDFDocumentLoadingTask } from 'pdfjs-dist';

export const pdfjsRender: EngineAdapter<'pdf-render'> = {
  slot: 'pdf-render',
  info: { id: 'pdfjs', version: '6.5.438', name: 'PDF.js', licence: 'Apache-2.0', downloadBytes: 560_000 },
  supports: () => true,
  load: async () => {
    const [pdfjs, { default: workerSrc }] = await Promise.all([
      import('pdfjs-dist/legacy/build/pdf.min.mjs'),
      import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'),
    ]);
    pdfjs.GlobalWorkerOptions.workerSrc = new URL(workerSrc, document.baseURI).href;
    let open: { file: Uint8Array; task: PDFDocumentLoadingTask } | undefined;

    return {
      async run({ file, page: number, width }) {
        if (open?.file !== file) {
          await open?.task.destroy();
          // PDF.js takes the bytes away with it, so hand it a copy.
          open = { file, task: pdfjs.getDocument({ data: file.slice(), wasmUrl: new URL('pdfjs/', document.baseURI).href }) };
        }
        const document_ = await open.task.promise;
        const page = await document_.getPage(number);
        const natural = page.getViewport({ scale: 1 });
        const viewport = page.getViewport({ scale: width / natural.width });
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(viewport.width);
        canvas.height = Math.round(viewport.height);
        await page.render({ canvas, viewport }).promise;
        const image = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height);
        page.cleanup();
        return { count: document_.numPages, image, size: [natural.width, natural.height] };
      },
      dispose: () => void open?.task.destroy(),
    };
  },
};
