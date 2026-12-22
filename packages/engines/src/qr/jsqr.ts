import type { EngineAdapter } from '@badda/core';

export const jsqrReader: EngineAdapter<'qr'> = {
  slot: 'qr',
  info: { id: 'jsqr', version: '1.4.0', name: 'jsQR', licence: 'Apache-2.0', downloadBytes: 50_000 },
  supports: () => true,
  load: async () => {
    const { default: read } = await import('jsqr');
    return { run: async ({ image }) => read(image.data, image.width, image.height)?.data || null };
  },
};
