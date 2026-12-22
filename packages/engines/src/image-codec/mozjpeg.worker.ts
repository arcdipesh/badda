import encode from '@jsquash/jpeg/encode';

self.onmessage = async (event: MessageEvent<{ id: number; image: ImageData; quality: number }>) => {
  const { id, image, quality } = event.data;
  try {
    const bytes = await encode(image, { quality });
    self.postMessage({ id, bytes }, { transfer: [bytes] });
  } catch (error) {
    self.postMessage({ id, error: String(error) });
  }
};
