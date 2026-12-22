import { useSignal } from '@preact/signals';
import { useEffect, useRef } from 'preact/hooks';
import { PHOTO_TYPES, type ImageFormat, type Localized, type ToolViewProps } from '@badda/core';
import { DownloadIcon, PhotoIcon, RedoIcon, ShareIcon, SyncIcon } from '@badda/ui';
import { TooSmallTarget, UnreadablePhoto, processPhoto, type Processed } from './run';

const TEXT = {
  limit: { en: 'Size limit in KB', ne: 'साइजको सीमा (KB)' },
  width: { en: 'Width in pixels', ne: 'चौडाइ (पिक्सेल)' },
  height: { en: 'Height in pixels', ne: 'उचाइ (पिक्सेल)' },
  format: { en: 'Save as', ne: 'यसमा सेभ गर' },
  blank: { en: 'Leave a box empty to keep it as it is. With both width and height, the edges are cropped to fit.', ne: 'नचाहिने ठाउँ खाली छोड। चौडाइ र उचाइ दुवै दिए किनारा काटेर मिलाइन्छ।' },
  choose: { en: 'Choose a photo', ne: 'फोटो छान' },
  another: { en: 'Choose another photo', ne: 'अर्को फोटो छान' },
  again: { en: 'Apply again', ne: 'फेरि गर' },
  turn: { en: 'Turn right', ne: 'दायाँ घुमाऊ' },
  save: { en: 'Save photo', ne: 'फोटो सेभ गर' },
  share: { en: 'Share photo', ne: 'फोटो पठाऊ' },
  bad: { en: 'Use a limit of 5 KB or more, and a width and height from 1 to 8000.', ne: 'सीमा ५ KB वा बढी, चौडाइ र उचाइ १ देखि ८००० सम्म राख।' },
  private: { en: 'Your photo stays on this device.', ne: 'फोटो यही डिभाइसमा रहन्छ।' },
  size: { en: 'Dimensions', ne: 'नाप' },
  made: { en: 'Engine', ne: 'इन्जिन' },
  alt: { en: 'Finished photo', ne: 'तयार फोटो' },
} satisfies Record<string, Localized>;
const FORMATS: Record<ImageFormat, [name: string, ending: string]> = {
  'image/jpeg': ['JPG', 'jpg'], 'image/png': ['PNG', 'png'], 'image/webp': ['WebP', 'webp'],
};

const show = (bytes: number) =>
  bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))}\u00a0KB` : `${(bytes / 1024 / 1024).toFixed(1)}\u00a0MB`;
/** Undefined for an empty box, NaN for a bad value. */
const read = (text: string, min: number, max: number) => {
  if (!text.trim()) return undefined;
  const n = Number(text);
  return n >= min && n <= max ? Math.round(n) : NaN;
};

/** 200 KB is what most forms ask for. "Make this smaller" about a photo that is already under it means a step further down. */
const smaller = (file?: File) => [200, 100, 50, 20, 10].find((kb) => !file || file.size > kb * 1024 * 1.2) ?? 5;

export function View({ slots, opened, made, ctx, lang, say }: ToolViewProps) {
  const only = slots.width || slots.format || slots.turn;
  const limit = useSignal(String(slots.kb ?? (only ? '' : smaller(opened?.[0]))));
  const width = useSignal(String(slots.width ?? ''));
  const height = useSignal(String(slots.height ?? ''));
  const format = useSignal((slots.format ?? (slots.turn && opened?.[0] && opened[0].type in FORMATS ? opened[0].type : 'image/jpeg')) as ImageFormat);
  const turn = useRef(Number(slots.turn ?? 0));
  const photo = useSignal<File | null>(null);
  const done = useSignal<{ file: File; url: string; info: Processed } | null>(null);
  const busy = useSignal(false);
  const job = useRef<AbortController | null>(null);

  const clear = () => {
    if (done.value) URL.revokeObjectURL(done.value.url);
    done.value = null;
  };
  useEffect(() => () => {
    job.current?.abort();
    clear();
  }, []);

  const kb = read(limit.value, 5, 100_000);
  const w = read(width.value, 1, 8000), h = read(height.value, 1, 8000);
  const ok = ![kb, w, h].some(Number.isNaN);

  async function work(file: File) {
    job.current?.abort();
    const mine = (job.current = new AbortController());
    clear();
    photo.value = file;
    if (kb && !w && !h && !turn.current && file.type === format.value && file.size <= kb * 1024) {
      busy.value = false;
      return say('photo-small', { from: show(file.size) });
    }
    busy.value = true;
    say('photo-working');
    try {
      const options = { format: format.value, maxBytes: kb && kb * 1024, width: w, height: h, turn: turn.current };
      const info = await processPhoto(file, options, ctx.engines, mine.signal);
      if (mine.signal.aborted) return;
      const name = `${file.name.replace(/(-badda)*\.[^.]+$/, '')}-badda.${FORMATS[options.format][1]}`;
      const result = new File([info.value], name, { type: options.format });
      done.value = { file: result, url: URL.createObjectURL(result), info };
      made?.([result]);
      // Smaller is only news when it was asked for.
      say(kb && result.size < file.size ? 'photo-done' : 'photo-ready', { from: show(file.size), to: show(result.size) });
    } catch (error) {
      if (mine.signal.aborted) return;
      if (error instanceof UnreadablePhoto) {
        photo.value = null;
        say('photo-unreadable');
      } else {
        if (!(error instanceof TooSmallTarget)) console.error(error);
        say(error instanceof TooSmallTarget ? 'photo-failed' : 'photo-broken');
      }
    } finally {
      if (job.current === mine) busy.value = false;
    }
  }

  async function choose() {
    const [file] = await ctx.platform.files.pick({ accept: PHOTO_TYPES });
    if (!file) return;
    turn.current = 0;
    await work(file);
  }

  useEffect(() => { if (opened?.[0]) void work(opened[0]); }, []);

  const number = (label: Localized, signal: typeof limit, value: number | undefined) => (
    <label class="field">
      <span>{label[lang]}</span>
      <input inputMode="numeric" value={signal.value} aria-invalid={Number.isNaN(value)} onInput={(e) => (signal.value = e.currentTarget.value)} />
    </label>
  );
  const result = done.value;
  return (
    <>
      {/* What was asked for comes first. The settings are there to change it. */}
      {result && (
        <figure class="photo">
          <img src={result.url} alt={TEXT.alt[lang]} />
          <dl class="facts">
            <div><dt>{TEXT.size[lang]}</dt><dd>{result.info.width} × {result.info.height}</dd></div>
            <div><dt>{TEXT.made[lang]}</dt><dd>{result.info.engine.name}</dd></div>
          </dl>
        </figure>
      )}
      {result && (
        <div class="actions">
        <button class="main" onClick={() => ctx.platform.files.save(result.file)}><DownloadIcon />{TEXT.save[lang]}</button>
        {ctx.platform.share && <button onClick={() => ctx.platform.share!([result.file])}><ShareIcon />{TEXT.share[lang]}</button>}
        </div>
      )}
      <div class="fields">
        {number(TEXT.limit, limit, kb)}
        <label class="field">
          <span>{TEXT.format[lang]}</span>
          <select value={format.value} onChange={(e) => (format.value = e.currentTarget.value as ImageFormat)}>
            {Object.entries(FORMATS).map(([type, [name]]) => <option key={type} value={type}>{name}</option>)}
          </select>
        </label>
        {number(TEXT.width, width, w)}
        {number(TEXT.height, height, h)}
      </div>
      <p class="note">{TEXT.blank[lang]}</p>
      {!ok && <p class="problem" role="alert">{TEXT.bad[lang]}</p>}
      <div class="actions">
        {photo.value && <button disabled={busy.value || !ok} onClick={() => work(photo.value!)}><SyncIcon />{TEXT.again[lang]}</button>}
        {photo.value && <button disabled={busy.value || !ok} onClick={() => { turn.current = (turn.current + 90) % 360; void work(photo.value!); }}><RedoIcon />{TEXT.turn[lang]}</button>}
        <button class={result ? '' : 'main'} disabled={busy.value || !ok} onClick={choose}><PhotoIcon />{(photo.value ? TEXT.another : TEXT.choose)[lang]}</button>
      </div>
      <p class="note">{TEXT.private[lang]}</p>
    </>
  );
}
