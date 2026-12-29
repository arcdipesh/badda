import type { FileFacts, QuickAction, ToolManifest } from './contracts';
import { fileKind } from './photo';
import { isExcel, openTable } from './table-file';

const LOOK = 320;
/**
 * Is this a photo of something written, on paper or a board? Light, colourless ground with many thin dark strokes in it.
 * Only a hint for the order of the suggestions, so it is quick and not clever.
 */
export function looksWritten(pixels: Uint8ClampedArray, width: number, height: number): boolean {
  const n = width * height, grey = new Uint8Array(n), light = new Uint8Array(n);
  let ground = 0;
  for (let i = 0; i < n; i++) {
    const r = pixels[i * 4]!, g = pixels[i * 4 + 1]!, b = pixels[i * 4 + 2]!, high = Math.max(r, g, b);
    grey[i] = (r * 2 + g * 5 + b) >> 3;
    if (high > 115 && high - Math.min(r, g, b) < high * 0.28) { light[i] = 1; ground++; }
  }
  if (ground < n * 0.3) return false;
  let strokes = 0;
  const FAR = 3, dark = (at: number, step: number) => light[at - step]! & light[at + step]! && Math.abs(grey[at - step]! - grey[at + step]!) < 26 && grey[at]! < (grey[at - step]! + grey[at + step]!) / 2 - 16;
  for (let y = FAR; y < height - FAR; y++) for (let x = FAR; x < width - FAR; x++) if (dark(y * width + x, FAR) || dark(y * width + x, FAR * width)) strokes++;
  return strokes > ground * 0.05;
}
/** Has at least a hundredth of it see-through. */
const seeThrough = (pixels: Uint8ClampedArray) => { let clear = 0; for (let i = 3; i < pixels.length; i += 4) if (pixels[i]! < 128) clear++; return clear > pixels.length / 400; };

/** What can be told from the outside, without looking in. */
export function outside(files: File[], after?: string): FileFacts | null {
  const [file] = files, kind = file && fileKind(file);
  if (!kind) return null;
  return { kind, count: files.length, bytes: Math.max(...files.map((f) => f.size)), name: file.name, end: /\.([a-z0-9]+)$/i.exec(file.name)?.[1]?.toLowerCase() ?? '', after };
}
/** Looks at the first file, so that Badda can offer what suits it. Never fails: what cannot be seen is left out. */
export async function lookAt(files: File[], after?: string): Promise<FileFacts | null> {
  const facts = outside(files, after), file = files[0]!;
  if (!facts) return null;
  try {
    if (isExcel(file.name)) {
      const read = file.size < 5_000_000 ? await openTable(file) : 'unread';
      return typeof read === 'string' ? facts : { ...facts, text: read[0]!.text.slice(0, 4000) };
    }
    if (facts.kind === 'text' || facts.kind === 'table') return { ...facts, text: await file.slice(0, 4000).text() };
    if (facts.kind !== 'photo') return facts;
    const photo = await createImageBitmap(file), { width, height } = photo, scale = Math.min(1, LOOK / Math.max(width, height)), canvas = document.createElement('canvas');
    [canvas.width, canvas.height] = [Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(height * scale))];
    const small = canvas.getContext('2d', { willReadFrequently: true })!;
    small.drawImage(photo, 0, 0, canvas.width, canvas.height);
    photo.close();
    const { data } = small.getImageData(0, 0, canvas.width, canvas.height);
    return { ...facts, width, height, clear: seeThrough(data), written: looksWritten(data, canvas.width, canvas.height) };
  } catch {
    return facts;
  }
}

/** Worth offering at all. */
const LEAST = 0.2, PLAIN = 0.5;
/** What to do with these files, best first. `tools` are the ones that can open them. */
export function suggest(tools: ToolManifest[], facts: FileFacts, kinds: FileFacts['kind'][], most = 6): { tool: ToolManifest; action: QuickAction }[] {
  return tools.flatMap((tool) => (tool.quick ?? [])
    .filter((q) => kinds.every((k) => !q.kinds || q.kinds.includes(k)) && (q.many === undefined || q.many === facts.count > 1))
    .map((action) => ({ tool, action, score: action.when ? action.when(facts) : tool.id === facts.after ? 0 : PLAIN })))
    .filter((s) => s.score >= LEAST)
    .sort((a, b) => b.score - a.score)
    .slice(0, most)
    .map(({ tool, action }) => ({ tool, action }));
}
