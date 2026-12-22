import type { EngineAdapter } from '@badda/core';

/** The browser's own encoder: no download, light on memory. */
export const canvasCodec: EngineAdapter<'image-codec'> = {
  slot: 'image-codec',
  info: { id: 'canvas', version: '1', name: 'Browser', licence: 'built in', downloadBytes: 0 },
  supports: () => true,
  load: async () => ({
    async run({ image, format, quality }) {
      const canvas = document.createElement('canvas');
      canvas.width = image.width;
      canvas.height = image.height;
      canvas.getContext('2d')!.putImageData(image, 0, 0);
      return new Promise<Blob>((resolve, reject) =>
        canvas.toBlob(
          // Browsers that cannot write a format quietly return PNG instead.
          (b) => (b?.type === format ? resolve(b) : reject(new Error(`this browser cannot write ${format}`))), format, quality / 100));
    },
  }),
};
