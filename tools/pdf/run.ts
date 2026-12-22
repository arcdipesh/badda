import { openPhoto, type EngineRunner, type ToolContext } from '@badda/core';

export class Unreadable extends Error {}
/** Long side of a photo placed in a PDF: sharp at A4 without a huge file. */
const PHOTO_SIDE = 2000;
const SHRINK_WIDTH = 1240;

type Step = (done: number, total: number) => void;

const bytesOf = async (blob: Blob) => new Uint8Array(await blob.arrayBuffer());

async function jpeg(engines: EngineRunner, image: ImageData, quality: number, signal: AbortSignal) {
  return (await engines.run('image-codec', { image, format: 'image/jpeg', quality }, signal)).value;
}

export async function photosToPdf(files: File[], { engines }: ToolContext, step: Step, signal: AbortSignal): Promise<Uint8Array> {
  const photos: { bytes: Uint8Array }[] = [];
  for (const [i, file] of files.entries()) {
    step(i, files.length);
    const photo = await openPhoto(file, engines, signal).catch(() => {
      throw new Unreadable(file.name);
    });
    const scale = Math.min(1, PHOTO_SIDE / Math.max(photo.width, photo.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(photo.width * scale));
    canvas.height = Math.max(1, Math.round(photo.height * scale));
    const paper = canvas.getContext('2d', { willReadFrequently: true })!;
    paper.fillStyle = '#fff';
    paper.fillRect(0, 0, canvas.width, canvas.height);
    paper.drawImage(photo, 0, 0, canvas.width, canvas.height);
    photo.close();
    photos.push({ bytes: await bytesOf(await jpeg(engines, paper.getImageData(0, 0, canvas.width, canvas.height), 82, signal)) });
  }
  return (await engines.run('pdf-edit', { op: 'photos', photos }, signal)).value;
}

export async function joinPdfs(files: File[], { engines }: ToolContext, signal: AbortSignal): Promise<Uint8Array> {
  return (await engines.run('pdf-edit', { op: 'join', files: await Promise.all(files.map(bytesOf)) }, signal)).value;
}

export async function pickPages(file: File, pages: number[], { engines }: ToolContext, signal: AbortSignal): Promise<Uint8Array> {
  return (await engines.run('pdf-edit', { op: 'pick', file: await bytesOf(file), pages }, signal)).value;
}

export async function countPages(file: File, { engines }: ToolContext): Promise<number> {
  return (await engines.run('pdf-render', { file: await bytesOf(file), page: 1, width: 40 })).value.count;
}

/** Turns every page into a picture. Good for scans; text can no longer be selected. */
export async function shrinkPdf(file: File, { engines }: ToolContext, step: Step, signal: AbortSignal): Promise<Uint8Array> {
  const bytes = await bytesOf(file);
  const photos: { bytes: Uint8Array; page: [number, number] }[] = [];
  for (let page = 1, count = 1; page <= count; page++) {
    const { value } = await engines.run('pdf-render', { file: bytes, page, width: SHRINK_WIDTH }, signal);
    count = value.count;
    step(page - 1, count);
    photos.push({ bytes: await bytesOf(await jpeg(engines, value.image, 55, signal)), page: value.size });
  }
  return (await engines.run('pdf-edit', { op: 'photos', photos }, signal)).value;
}

export async function pagesToPhotos(file: File, pages: number[], { engines }: ToolContext, step: Step, signal: AbortSignal): Promise<File[]> {
  const bytes = await bytesOf(file);
  const base = file.name.replace(/\.pdf$/i, '');
  const photos: File[] = [];
  for (const [i, page] of pages.entries()) {
    step(i, pages.length);
    const { value } = await engines.run('pdf-render', { file: bytes, page, width: 1600 }, signal);
    photos.push(new File([await jpeg(engines, value.image, 88, signal)], `${base}-${page}.jpg`, { type: 'image/jpeg' }));
  }
  return photos;
}
