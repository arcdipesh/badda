import type { EngineRunner } from './contracts';

/** What to offer in a file picker. Some phones leave HEIC out of image/*. */
export const PHOTO_TYPES = 'image/*,.heic,.heif';

async function isHeic(file: Blob): Promise<boolean> {
  const start = String.fromCharCode(...new Uint8Array(await file.slice(4, 12).arrayBuffer()));
  return /^ftyp(heic|heix|hevc|hevx|heim|heis|mif1|msf1)/.test(start);
}

/** Opens any photo the browser knows, and iPhone HEIC photos through the `heic` engine. Rejects when it cannot. */
export async function openPhoto(file: Blob, engines: EngineRunner, signal?: AbortSignal): Promise<ImageBitmap> {
  try {
    return await createImageBitmap(file);
  } catch (error) {
    if (!(await isHeic(file))) throw error;
    return createImageBitmap((await engines.run('heic', { file }, signal)).value);
  }
}
