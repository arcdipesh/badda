import type { ImageEncodeInput } from '@badda/core';

self.onmessage = async (event: MessageEvent<ImageEncodeInput & { id: number }>) => {
  const { id, image, format, quality } = event.data;
  try {
    const bytes = format === 'image/webp'
      ? await (await import('@jsquash/webp/encode')).default(image, { quality })
      : await (await import('@jsquash/jpeg/encode')).default(image, { quality });
    self.postMessage({ id, type: format, bytes }, { transfer: [bytes] });
  } catch (error) {
    self.postMessage({ id, error: String(error) });
  }
};
