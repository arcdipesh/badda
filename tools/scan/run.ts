import { openPhoto, type Corner, type ToolContext } from '@badda/core';
import { applyLook, type Look } from './look';
import { flatten, isA4 } from './warp';

export interface Page {
  id: number;
  file: File;
  corners: Corner[];
  turns: number;
  jpeg: Blob;
  url: string;
  width: number;
  height: number;
}

/** About 200 dots per inch on A4. */
const LONGEST = 2300;
const PREVIEW = 1400;
/** Real pages score 0.84 or more in our test photos, and photos without one 0.58 or less. */
export const SURE = 0.7;
export const WHOLE: Corner[] = [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 1 }];
export const INSET: Corner[] = WHOLE.map(({ x, y }) => ({ x: 0.08 + x * 0.84, y: 0.08 + y * 0.84 }));

const mean = (list: number[]) => list.reduce((sum, v) => sum + v, 0) / list.length;

function pixels(photo: ImageBitmap, limit: number): ImageData {
  const scale = Math.min(1, limit / Math.max(photo.width, photo.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(photo.width * scale));
  canvas.height = Math.max(1, Math.round(photo.height * scale));
  const paper = canvas.getContext('2d', { willReadFrequently: true })!;
  paper.fillStyle = '#fff';
  paper.fillRect(0, 0, canvas.width, canvas.height);
  paper.imageSmoothingQuality = 'high';
  paper.drawImage(photo, 0, 0, canvas.width, canvas.height);
  return paper.getImageData(0, 0, canvas.width, canvas.height);
}

/** A picture to place the corners on, with Badda's best guess. */
export async function findPage(file: File, { engines }: ToolContext, signal: AbortSignal) {
  const photo = await openPhoto(file, engines, signal);
  const image = pixels(photo, PREVIEW);
  photo.close();
  const { value: guess } = await engines.run('scan-edges', { image }, signal);
  const { value: preview } = await engines.run('image-codec', { image, format: 'image/jpeg', quality: 80 }, signal);
  const sure = !!guess && guess.confidence >= SURE;
  return { url: URL.createObjectURL(preview), width: image.width, height: image.height, corners: sure ? guess.corners : INSET, sure };
}

export async function makePage(from: Pick<Page, 'id' | 'file' | 'corners' | 'turns'>, look: Look, { engines }: ToolContext, signal: AbortSignal): Promise<Page> {
  const photo = await openPhoto(from.file, engines, signal);
  // A hair inside the corners, so no sliver of the table is left along the edges.
  const middle = { x: mean(from.corners.map((c) => c.x)), y: mean(from.corners.map((c) => c.y)) };
  const trimmed = from.corners === WHOLE ? WHOLE : from.corners.map(({ x, y }) => ({ x: x + (middle.x - x) * 0.012, y: y + (middle.y - y) * 0.012 }));
  // 4000 dots is plenty to read from, and keeps memory in check.
  const flat = flatten(pixels(photo, 4000), trimmed, from.turns, LONGEST);
  photo.close();
  applyLook(flat, look);
  const image = new ImageData(flat.data, flat.width, flat.height);
  const { value: jpeg } = await engines.run('image-codec', { image, format: 'image/jpeg', quality: look === 'print' ? 60 : 80 }, signal);
  return { ...from, jpeg, url: URL.createObjectURL(jpeg), width: flat.width, height: flat.height };
}

export async function makePdf(pages: Page[], { engines }: ToolContext, signal: AbortSignal): Promise<File> {
  const photos = await Promise.all(pages.map(async ({ jpeg, width, height }) => ({
    bytes: new Uint8Array(await jpeg.arrayBuffer()),
    // A4 pages fill the sheet. Cards and slips are centred on one.
    page: isA4(width, height) ? ((width > height ? [841.89, 595.28] : [595.28, 841.89]) as [number, number]) : undefined,
  })));
  const { value } = await engines.run('pdf-edit', { op: 'photos', photos }, signal);
  return new File([value as BlobPart], `scan-${pages.length}-page${pages.length > 1 ? 's' : ''}.pdf`, { type: 'application/pdf' });
}
