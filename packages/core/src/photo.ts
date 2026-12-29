import type { EngineRunner, FileKind } from './contracts';

/** What a file is, from its type and, when that is missing, the end of its name. */
export function fileKind({ name, type }: Pick<File, 'name' | 'type'>): FileKind | null {
  const end = /\.([a-z0-9]+)$/i.exec(name)?.[1]?.toLowerCase() ?? '';
  if (type === 'application/pdf' || end === 'pdf') return 'pdf';
  if (/^image\/(jpeg|png|webp|hei[cf])$/.test(type) || /^(jpe?g|png|webp|hei[cf])$/.test(end)) return 'photo';
  if (/^text\/(csv|tab-separated-values)$/.test(type) || /^(csv|tsv|xlsx|xlsm|xls)$/.test(end)) return 'table';
  if (type === 'text/plain' || end === 'txt') return 'text';
  if (/^(docx|pptx)$/.test(end)) return 'office';
  return null;
}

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
