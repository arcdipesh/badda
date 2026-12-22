import type { EngineAdapter } from '@badda/core';

const A4: [number, number] = [595.28, 841.89];
const MARGIN = 24;

export const pdfLibEdit: EngineAdapter<'pdf-edit'> = {
  slot: 'pdf-edit',
  info: { id: 'pdf-lib', version: '1.17.1', name: 'pdf-lib', licence: 'MIT', downloadBytes: 180_000 },
  supports: () => true,
  load: async () => {
    const { PDFDocument } = await import('pdf-lib');
    return {
      async run(edit) {
        const out = await PDFDocument.create();
        if (edit.op === 'join') {
          for (const file of edit.files) {
            const source = await PDFDocument.load(file);
            for (const page of await out.copyPages(source, source.getPageIndices())) out.addPage(page);
          }
        } else if (edit.op === 'pick') {
          const source = await PDFDocument.load(edit.file);
          for (const page of await out.copyPages(source, edit.pages.map((n) => n - 1))) out.addPage(page);
        } else {
          for (const { bytes, page: size } of edit.photos) {
            const photo = bytes[0] === 0x89 ? await out.embedPng(bytes) : await out.embedJpg(bytes);
            if (size) {
              out.addPage(size).drawImage(photo, { x: 0, y: 0, width: size[0], height: size[1] });
              continue;
            }
            const [w, h] = photo.width > photo.height ? [A4[1], A4[0]] : A4;
            const scale = Math.min((w - 2 * MARGIN) / photo.width, (h - 2 * MARGIN) / photo.height);
            const [pw, ph] = [photo.width * scale, photo.height * scale];
            out.addPage([w, h]).drawImage(photo, { x: (w - pw) / 2, y: (h - ph) / 2, width: pw, height: ph });
          }
        }
        return out.save();
      },
    };
  },
};
