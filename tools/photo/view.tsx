import { useSignal } from '@preact/signals';
import { useEffect, useLayoutEffect, useRef } from 'preact/hooks';
import { PHOTO_TYPES, adToBs, openPhoto, type ImageFormat, type Localized, type Slots, type ToolViewProps } from '@badda/core';
import { AutoIcon, BeforeIcon, CropIcon, DownloadIcon, FlipIcon, LightIcon, NameIcon, PhotoIcon, RedoIcon, ResetIcon, ResizeIcon, RotateIcon, ShareIcon, UndoIcon } from '@badda/ui';
import { BLANK, linesOf, write, type Caption } from './caption';
import { DIALS, NONE, WHOLE, adjust, flip, improve, shaped, turn, turned, untouched, type Edit } from './edit';
import { Frame } from './frame';
import { PASSPORT, readBack, readLook } from './read';
import { TooSmallTarget, draw, keptSize, processPhoto } from './run';

const TEXT = {
  look: { en: 'Light', ne: 'उज्यालो' },
  crop: { en: 'Crop', ne: 'काट' },
  size: { en: 'Size', ne: 'साइज' },
  name: { en: 'Name', ne: 'नाम' },
  who: { en: 'Name on the photo', ne: 'फोटोमा लेख्ने नाम' },
  when: { en: 'Date on the photo', ne: 'फोटोमा लेख्ने मिति' },
  bs: { en: 'Today, BS', ne: 'आज, वि.सं.' },
  ad: { en: 'Today, AD', ne: 'आज, ई.सं.' },
  strip: { en: 'White strip', ne: 'सेतो पट्टी' },
  over: { en: 'On the photo', ne: 'फोटोमाथि' },
  letters: { en: 'Letter size', ne: 'अक्षरको साइज' },
  check: { en: 'Write them the way the form asks. The strip covers the bottom of the photo.', ne: 'फाराममा मागेजस्तै लेख। पट्टीले फोटोको तलको भाग ढाक्छ।' },
  parts: { en: 'What to change', ne: 'के मिलाउने' },
  auto: { en: 'Improve it', ne: 'राम्रो बनाऊ' },
  grey: { en: 'Black and white', ne: 'कालो र सेतो' },
  light: { en: 'Light', ne: 'उज्यालो' },
  contrast: { en: 'Contrast', ne: 'कन्ट्रास्ट' },
  colour: { en: 'Colour', ne: 'रङ' },
  warm: { en: 'Cool to warm', ne: 'चिसोदेखि न्यानो' },
  sharp: { en: 'Sharpness', ne: 'प्रस्ट' },
  blur: { en: 'Blur', ne: 'धमिलो' },
  tilt: { en: 'Straighten', ne: 'सोझो पार' },
  shape: { en: 'Shape', ne: 'आकार' },
  free: { en: 'Free', ne: 'जस्तो पनि' },
  square: { en: 'Square', ne: 'चौकोर' },
  passport: { en: 'Passport', ne: 'पासपोर्ट' },
  turn: { en: 'Turn right', ne: 'दायाँ घुमाऊ' },
  flip: { en: 'Mirror', ne: 'ऐना जस्तो' },
  undo: { en: 'Undo', ne: 'फिर्ता लेऊ' },
  redo: { en: 'Redo', ne: 'फेरि गर' },
  before: { en: 'Show before', ne: 'पहिलेको हेर' },
  reset: { en: 'Back to the original', ne: 'सुरुकै बनाऊ' },
  limit: { en: 'Size limit in KB', ne: 'साइजको सीमा (KB)' },
  width: { en: 'Width in pixels', ne: 'चौडाइ (पिक्सेल)' },
  height: { en: 'Height in pixels', ne: 'उचाइ (पिक्सेल)' },
  format: { en: 'Save as', ne: 'यसमा सेभ गर' },
  blank: { en: 'Leave a box empty to keep it as it is. With both width and height, the edges are cropped to fit.', ne: 'नचाहिने ठाउँ खाली छोड। चौडाइ र उचाइ दुवै दिए किनारा काटेर मिलाइन्छ।' },
  choose: { en: 'Choose a photo', ne: 'फोटो छान' },
  another: { en: 'Choose another photo', ne: 'अर्को फोटो छान' },
  save: { en: 'Save photo', ne: 'फोटो सेभ गर' },
  share: { en: 'Share photo', ne: 'फोटो पठाऊ' },
  bad: { en: 'Use a limit of 5 KB or more, and a width and height from 1 to 8000.', ne: 'सीमा ५ KB वा बढी, चौडाइ र उचाइ १ देखि ८००० सम्म राख।' },
  private: { en: 'Your photo stays on this device.', ne: 'फोटो यही डिभाइसमा रहन्छ।' },
  dims: { en: 'Dimensions', ne: 'नाप' },
  file: { en: 'File', ne: 'फाइल' },
  made: { en: 'Engine', ne: 'इन्जिन' },
  alt: { en: 'Finished photo', ne: 'तयार फोटो' },
} satisfies Record<string, Localized>;
const FORMATS: Record<ImageFormat, [name: string, ending: string]> = {
  'image/jpeg': ['JPG', 'jpg'], 'image/png': ['PNG', 'png'], 'image/webp': ['WebP', 'webp'],
};
const SHAPES: [label: Localized, ratio: number | null][] = [
  [TEXT.free, null], [TEXT.square, 1], [{ en: '3:4', ne: '३:४' }, 3 / 4], [{ en: '4:3', ne: '४:३' }, 4 / 3], [{ en: '16:9', ne: '१६:९' }, 16 / 9],
];
/** Long side of the copy on the screen. The saved photo is made from the original. */
const PREVIEW = 1100;

type Part = 'look' | 'crop' | 'size' | 'name';
/** All of it goes back with one undo. */
interface State { edit: Edit; limit: string; width: string; height: string; format: ImageFormat }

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
const formatOf = (file?: File) => (file && file.type in FORMATS ? (file.type as ImageFormat) : 'image/jpeg');
/** Numbers only, as forms write them: 2083-09-14. */
function today(calendar: 'bs' | 'ad'): string {
  const now = new Date(), ad = { year: now.getFullYear(), month: now.getMonth() + 1, day: now.getDate() }, { year, month, day } = calendar === 'ad' ? ad : adToBs(ad)!;
  return [year, month, day].map((n) => String(n).padStart(2, '0')).join('-');
}
const same = (a: State, b: State) => JSON.stringify(a) === JSON.stringify(b);

export function View({ slots, opened, made, hear, ctx, lang, say }: ToolViewProps) {
  /** These ask for a file to send somewhere, so a JPG unless something else was said. */
  const forForm = !!(slots.kb || slots.less || slots.width || slots.height);
  const now = useSignal<State>({
    edit: NONE, limit: String(slots.kb ?? (slots.less ? smaller(opened?.[0]) : '')), width: String(slots.width ?? ''), height: String(slots.height ?? ''),
    format: (slots.format ?? (forForm ? 'image/jpeg' : formatOf(opened?.[0]))) as ImageFormat,
  });
  const past = useSignal<State[]>([]), later = useSignal<State[]>([]);
  /** The state before the finger went down on a slider. */
  const settled = useRef(now.value);
  const photo = useSignal<{ file: File; bitmap: ImageBitmap } | null>(null);
  const part = useSignal<Part>(slots.width && slots.width === PASSPORT.width || slots.crop ? 'crop' : forForm || slots.format ? 'size' : 'look');
  const ratio = useSignal<number | null>(null);
  const before = useSignal(false);
  const done = useSignal<{ file: File; url: string; width: number; height: number; engine?: string } | null>(null);
  const busy = useSignal(false), opening = useSignal(false);
  const screen = useRef<HTMLCanvasElement>(null);
  const job = useRef(new AbortController());
  /** Badda speaks after a request, not after every touch of a slider. */
  const tell = useRef(false);
  const first = useRef(true), turnOf = useRef(0);

  const { edit, format } = now.value;
  /** Letters are drawn on the canvas, so their font has to be here first. */
  const font = useSignal(''), captioned = linesOf(edit.caption).join('\n');
  useEffect(() => {
    if (!captioned) return;
    const family = getComputedStyle(document.body).fontFamily;
    let gone = false;
    void document.fonts.load(`600 40px ${family}`, captioned).catch(() => []).then(() => { if (!gone) font.value = family; });
    return () => { gone = true; };
  }, [captioned]);
  const kb = read(now.value.limit, 5, 100_000), w = read(now.value.width, 1, 8000), h = read(now.value.height, 1, 8000);
  const ok = ![kb, w, h].some(Number.isNaN);

  const forget = () => { if (done.value) URL.revokeObjectURL(done.value.url); done.value = null; };
  useEffect(() => () => { job.current.abort(); turnOf.current++; forget(); photo.value?.bitmap.close(); }, []);

  /* ---- changing it ---- */

  /** Shown at once. `keep` makes it one step of undo. */
  function change(next: Partial<State>, keep = true) {
    now.value = { ...now.value, ...next };
    before.value = false;
    if (keep) settle();
  }
  function settle() {
    if (same(settled.current, now.value)) return;
    past.value = [...past.value, settled.current].slice(-60);
    later.value = [];
    settled.current = now.value;
  }
  const go = (from: typeof past, to: typeof past) => {
    const next = from.value.at(-1);
    if (!next) return;
    [to.value, from.value] = [[...to.value, now.value], from.value.slice(0, -1)];
    [now.value, settled.current, ratio.value] = [next, next, null];
  };
  const frame = () => (photo.value ? turned(photo.value.bitmap, now.value.edit.turn) : { width: 1, height: 1 });
  /** Width and height that are both given fix the shape of the part that is kept. */
  const fit = (state: State): State => {
    const [a, b] = [read(state.width, 1, 8000), read(state.height, 1, 8000)];
    return a && b && photo.value ? { ...state, edit: { ...state.edit, crop: shaped(a / b, turned(photo.value.bitmap, state.edit.turn)) } } : state;
  };
  function turnBy(degrees: number) {
    const { width, height } = now.value;
    ratio.value = ratio.value && degrees % 180 ? 1 / ratio.value : ratio.value;
    change({ edit: turn(now.value.edit, degrees), ...(degrees % 180 && width && height ? { width: height, height: width } : {}) });
  }
  function shapeTo(to: number | null, size?: { width: number; height: number }) {
    ratio.value = to;
    const free = now.value.width && now.value.height ? { width: '', height: '' } : {};
    change({ edit: { ...now.value.edit, crop: to ? shaped(to, frame()) : now.value.edit.crop }, ...(size ? { width: String(size.width), height: String(size.height) } : free) });
  }
  function better() {
    const copy = preview(now.value.edit);
    if (copy) change({ edit: { ...now.value.edit, ...improve(copy.data) } });
  }
  /** What was asked for in words, on top of what is there. */
  function apply(asked: Slots) {
    if (asked.write) {
      const old = now.value.edit.caption ?? BLANK, day = asked.date === 'bs' || asked.date === 'ad' ? today(asked.date) : asked.date;
      change({ edit: { ...now.value.edit, caption: { ...old, name: String(asked.name ?? old.name), date: String(day ?? old.date) } } });
      part.value = 'name';
    }
    if (asked.turn) turnBy(Number(asked.turn));
    if (asked.flip) change({ edit: flip(now.value.edit, asked.flip === 'over') });
    const next = { ...now.value.edit };
    for (const [dial, low] of DIALS) if (asked[dial]) next[dial] = Math.min(100, Math.max(low, next[dial] + Number(asked[dial])));
    change({ edit: next });
    if (asked.look === 'auto') better();
    if (asked.crop && asked.crop !== 'free') {
      const [a, b] = String(asked.crop).split(':').map(Number);
      shapeTo(a! / b!);
    }
    if (asked.crop) part.value = 'crop';
    else if (Object.keys(asked).some((k) => k === 'look' || DIALS.some(([d]) => d === k))) part.value = 'look';
  }

  /* ---- showing it ---- */

  const cache = useRef<{ key: string; image: ImageData } | null>(null);
  /** A small copy, turned and cropped but with its own light. Kept, so that a slider only has to change the light. */
  function preview(of: Edit): ImageData | null {
    const { bitmap } = photo.value ?? {};
    if (!bitmap) return null;
    const { turn: t, flip: f, tilt, crop } = of, size = keptSize(bitmap, of), scale = Math.min(1, PREVIEW / Math.max(size.width, size.height));
    const key = JSON.stringify([t, f, tilt, crop, photo.value!.file.name, photo.value!.file.lastModified, photo.value!.file.size]);
    if (cache.current?.key !== key) cache.current = { key, image: draw(bitmap, of, { width: Math.max(1, Math.round(size.width * scale)), height: Math.max(1, Math.round(size.height * scale)) }, false) };
    return cache.current.image;
  }
  const cropping = part.value === 'crop', shown: Edit = cropping ? { ...edit, crop: WHOLE } : edit;
  useLayoutEffect(() => {
    const canvas = screen.current, copy = preview(shown);
    if (!canvas || !copy) return;
    const image = new ImageData(new Uint8ClampedArray(copy.data), copy.width, copy.height);
    if (!before.value) adjust(image.data, image.width, image.height, edit);
    [canvas.width, canvas.height] = [image.width, image.height];
    const pen = canvas.getContext('2d')!;
    pen.putImageData(image, 0, 0);
    if (edit.caption && font.value && !cropping) write(pen, image, edit.caption, font.value);
  }, [photo.value, edit, cropping, before.value, font.value]);

  /* ---- making it ---- */

  useEffect(() => {
    job.current.abort();
    // The letters are on their way.
    if (!photo.value || !ok || (captioned && !font.value)) return;
    const { signal } = (job.current = new AbortController()), { file, bitmap } = photo.value;
    busy.value = true;
    // A slider moves many times a second. The file is made when it rests.
    const wait = setTimeout(async () => {
      try {
        // Nothing to change: the same file, not a copy that lost some quality.
        const asIs = untouched(edit) && !w && !h && file.type === format && !(kb && file.size > kb * 1024);
        const info = asIs ? null : await processPhoto(bitmap, { format, maxBytes: kb && kb * 1024, width: w, height: h, edit, font: font.value }, ctx.engines, signal);
        if (signal.aborted) return;
        const name = `${file.name.replace(/(-badda)*\.[^.]+$/, '')}-badda.${FORMATS[format][1]}`;
        const result = info ? new File([info.value], name, { type: format }) : file;
        forget();
        done.value = { file: result, url: URL.createObjectURL(result), width: info?.width ?? bitmap.width, height: info?.height ?? bitmap.height, engine: info?.engine.name };
        made?.([result]);
        if (tell.current) {
          const free = part.value === 'crop' && !kb && !w && (edit.crop === WHOLE || !info);
          // Smaller is only news when it was asked for.
          say(free ? 'photo-crop' : part.value === 'name' && !edit.caption?.name ? 'photo-name' : !info ? (kb ? 'photo-small' : 'photo-open') : kb && result.size < file.size ? 'photo-done' : 'photo-ready', { from: show(file.size), to: show(result.size) });
        }
        tell.current = false;
      } catch (error) {
        if (signal.aborted) return;
        forget();
        tell.current = false;
        if (!(error instanceof TooSmallTarget)) console.error(error);
        say(error instanceof TooSmallTarget ? 'photo-failed' : 'photo-broken');
      } finally {
        if (!signal.aborted) busy.value = false;
      }
    }, tell.current ? 0 : 300);
    return () => { clearTimeout(wait); job.current.abort(); };
  }, [photo.value, now.value, captioned ? font.value : '']);

  async function take(file: File) {
    const mine = ++turnOf.current;
    job.current.abort();
    opening.value = true;
    say('photo-working');
    const bitmap = await openPhoto(file, ctx.engines).catch(() => null);
    if (mine !== turnOf.current) return bitmap?.close();
    opening.value = false;
    forget();
    photo.value?.bitmap.close();
    cache.current = null;
    [past.value, later.value] = [[], []];
    if (!bitmap) {
      [photo.value, busy.value] = [null, false];
      return say('photo-unreadable');
    }
    tell.current = true;
    photo.value = { file, bitmap };
    const { limit } = now.value, asked = first.current;
    now.value = fit({ ...now.value, edit: NONE, limit: slots.less && limit ? String(smaller(file)) : limit, format: forForm || slots.format ? now.value.format : formatOf(file) });
    settled.current = now.value;
    if (asked) apply(slots);
    first.current = false;
  }
  async function choose() {
    const [file] = await ctx.platform.files.pick({ accept: PHOTO_TYPES });
    if (file) await take(file);
  }

  // "Ali ujyalo gara", "aba crop gara", "undo": about the photo on the screen, always from the original.
  const latest = useRef<(raw: string) => boolean>(() => false);
  latest.current = (raw) => {
    if (!photo.value) return false;
    const back = readBack(raw), asked = readLook(raw);
    if (back === 'undo') { if (past.value.length) { tell.current = true; go(past, later); } return true; }
    if (back === 'reset') { tell.current = true; reset(); return true; }
    // Sizes and formats are a new request, about this result.
    if (!Object.keys(asked).length || !asked.write && /\d\s*[x×*]\s*\d|\b[km]b\b|केबी|jpe?g|png|webp|passport|पासपोर्ट/i.test(raw)) return false;
    tell.current = true;
    const old = now.value;
    apply(asked);
    if (old === now.value || same(old, now.value)) { tell.current = false; say(asked.crop ? 'photo-crop' : asked.write ? 'photo-name' : 'photo-open'); }
    return true;
  };
  function reset() {
    ratio.value = null;
    change({ edit: NONE, limit: '', width: '', height: '', format: formatOf(photo.value!.file) });
  }
  useEffect(() => {
    hear?.((raw) => latest.current(raw));
    if (opened?.[0]) void take(opened[0]);
    return () => hear?.(null);
  }, []);

  /* ---- the page ---- */

  const t = (key: keyof typeof TEXT) => TEXT[key][lang];
  const field = (key: 'limit' | 'width' | 'height', value: number | undefined) => (
    <label class="field">
      <span>{t(key)}</span>
      <input
        inputMode="numeric" value={now.value[key]} aria-invalid={Number.isNaN(value)}
        onInput={(e) => change({ [key]: e.currentTarget.value }, false)}
        onChange={() => { if (key !== 'limit') now.value = fit(now.value); ratio.value = null; settle(); }}
      />
    </label>
  );
  const slider = (key: keyof typeof TEXT, value: number, low: number, high: number, set: (v: number) => Edit) => (
    <label class="dial" key={key}>
      <span>{t(key)}<small aria-hidden="true">{value}</small></span>
      <input type="range" min={low} max={high} value={value} onInput={(e) => change({ edit: set(Number(e.currentTarget.value)) }, false)} onChange={settle} />
    </label>
  );
  const sizePart = (
    <>
      <div class="fields">
        {field('limit', kb)}
        <label class="field">
          <span>{t('format')}</span>
          <select value={format} onChange={(e) => change({ format: e.currentTarget.value as ImageFormat })}>
            {Object.entries(FORMATS).map(([type, [name]]) => <option key={type} value={type}>{name}</option>)}
          </select>
        </label>
        {field('width', w)}
        {field('height', h)}
      </div>
      <p class="note">{t('blank')}</p>
      {!ok && <p class="problem" role="alert">{t('bad')}</p>}
    </>
  );
  if (!photo.value) {
    return (
      <>
        {sizePart}
        <div class="actions"><button class="main" disabled={opening.value || !ok} onClick={choose}><PhotoIcon />{t('choose')}</button></div>
        <p class="note">{t('private')}</p>
      </>
    );
  }
  const result = done.value, onScreen = cropping ? frame() : w && h ? { width: w, height: h } : keptSize(photo.value.bitmap, edit), aspect = onScreen.width / onScreen.height;
  const caption = edit.caption ?? BLANK, captionTo = (next: Partial<Caption>, keep = true) => change({ edit: { ...now.value.edit, caption: { ...(now.value.edit.caption ?? BLANK), ...next } } }, keep);
  const passport = w === PASSPORT.width && h === PASSPORT.height, shape = w && h ? w / h : ratio.value;
  const tool = (key: keyof typeof TEXT, Icon: typeof UndoIcon, run: () => void, off = false, pressed?: boolean) => (
    <button type="button" aria-label={t(key)} title={t(key)} disabled={off} aria-pressed={pressed} onClick={run}><Icon size={22} /></button>
  );
  return (
    <div class="studio">
      <figure class={`photo stage${format === 'image/jpeg' ? '' : ' clear'}`}>
        <div class="sight" style={{ aspectRatio: String(aspect), width: `min(100%, calc(var(--tall) * ${aspect}), ${cropping ? '100%' : `max(12rem, ${result?.width ?? onScreen.width}px)`})` }}>
          <canvas ref={screen} />
          {/* The finished file itself, so that what is seen is what is saved. */}
          {result && !busy.value && !cropping && !before.value && <img src={result.url} alt={t('alt')} />}
          {cropping && <Frame rect={edit.crop} shape={shape ? (shape * onScreen.height) / onScreen.width : null} lang={lang} onMove={(crop) => change({ edit: { ...now.value.edit, crop } }, false)} onEnd={settle} />}
        </div>
      </figure>
      <div class="under">
      <div class="bar" role="toolbar" aria-label={t('parts')}>
        {tool('undo', UndoIcon, () => go(past, later), !past.value.length)}
        {tool('redo', RedoIcon, () => go(later, past), !later.value.length)}
        {tool('turn', RotateIcon, () => turnBy(90))}
        {tool('flip', FlipIcon, () => change({ edit: flip(now.value.edit) }))}
        {tool('before', BeforeIcon, () => (before.value = !before.value), !DIALS.some(([d]) => edit[d]), before.value)}
        {tool('reset', ResetIcon, reset, untouched(edit) && !now.value.limit && !now.value.width && !now.value.height)}
      </div>
        <dl class="facts">
          <div><dt>{t('dims')}</dt><dd>{result ? `${result.width} × ${result.height}` : '…'}</dd></div>
          <div><dt>{t('file')}</dt><dd>{result ? show(result.file.size) : '…'}</dd></div>
          {result?.engine && <div><dt>{t('made')}</dt><dd>{result.engine}</dd></div>}
        </dl>
      </div>
      <div class="panel">
        <div class="pair" role="group" aria-label={t('parts')}>
          {([['look', LightIcon], ['crop', CropIcon], ['size', ResizeIcon], ['name', NameIcon]] as const).map(([p, Icon]) => <button key={p} type="button" aria-pressed={part.value === p} onClick={() => (part.value = p)}><Icon size={20} /> {t(p)}</button>)}
        </div>
        {part.value === 'look' && (
          <>
            <div class="shapes">
              <button type="button" onClick={better}><AutoIcon size={20} />{t('auto')}</button>
              <button type="button" aria-pressed={edit.colour === -100} onClick={() => change({ edit: { ...edit, colour: edit.colour === -100 ? 0 : -100 } })}>{t('grey')}</button>
            </div>
            {DIALS.map(([dial, low]) => slider(dial, edit[dial], low, 100, (v) => ({ ...now.value.edit, [dial]: v })))}
          </>
        )}
        {cropping && (
          <>
            <div class="shapes" role="group" aria-label={t('shape')}>
              {SHAPES.map(([label, to]) => <button key={label.en} type="button" aria-pressed={!passport && shape === to} onClick={() => shapeTo(to)}>{label[lang]}</button>)}
              <button type="button" aria-pressed={passport} onClick={() => shapeTo(PASSPORT.width / PASSPORT.height, PASSPORT)}>{t('passport')}</button>
            </div>
            {slider('tilt', edit.tilt, -20, 20, (tilt) => ({ ...now.value.edit, tilt }))}
          </>
        )}
        {part.value === 'size' && sizePart}
        {part.value === 'name' && (
          <>
            {(['name', 'date'] as const).map((key) => (
              <label class="field" key={key}>
                <span>{t(key === 'name' ? 'who' : 'when')}</span>
                <input type="text" autocomplete="off" maxLength={60} value={caption[key]} onInput={(e) => captionTo({ [key]: e.currentTarget.value }, false)} onChange={settle} />
              </label>
            ))}
            <div class="shapes">{(['bs', 'ad'] as const).map((c) => <button key={c} type="button" onClick={() => captionTo({ date: today(c) })}>{t(c)}</button>)}</div>
            <div class="shapes" role="group">{([false, true]).map((over) => <button key={String(over)} type="button" aria-pressed={caption.over === over} onClick={() => captionTo({ over })}>{t(over ? 'over' : 'strip')}</button>)}</div>
            {slider('letters', caption.size, 50, 200, (size) => ({ ...now.value.edit, caption: { ...caption, size } }))}
            <p class="note">{t('check')}</p>
          </>
        )}
        <div class="actions">
          <button class="main" disabled={busy.value || !result} onClick={() => ctx.platform.files.save(result!.file)}><DownloadIcon />{t('save')}</button>
          {ctx.platform.share && <button disabled={busy.value || !result} onClick={() => ctx.platform.share!([result!.file])}><ShareIcon />{t('share')}</button>}
          <button disabled={opening.value} onClick={choose}><PhotoIcon />{t('another')}</button>
        </div>
        <p class="note">{t('private')}</p>
      </div>
    </div>
  );
}
