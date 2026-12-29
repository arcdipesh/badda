import { useSignal } from '@preact/signals';
import { useEffect, useRef } from 'preact/hooks';
import { PHOTO_TYPES, openPhoto, type EngineRunner, type Localized, type ToolViewProps } from '@badda/core';
import { BrushIcon, DownloadIcon, EraseIcon, PhotoIcon, ShareIcon, UndoIcon } from '@badda/ui';
import { Paint, type Brush } from './paint';
import { kept, place, refineMask } from './refine';

const TEXT = {
  background: { en: 'New background', ne: 'नयाँ ब्याकग्राउन्ड' },
  clear: { en: 'Clear', ne: 'पारदर्शी' },
  white: { en: 'White', ne: 'सेतो' },
  blue: { en: 'Blue', ne: 'नीलो' },
  red: { en: 'Red', ne: 'रातो' },
  own: { en: 'Another colour', ne: 'अरू रङ' },
  colour: { en: 'Colour', ne: 'रङ' },
  fix: { en: 'Fix it by hand', ne: 'हातले मिलाऊ' },
  erase: { en: 'Erase', ne: 'मेटाऊ' },
  back: { en: 'Bring back', ne: 'फिर्ता ल्याऊ' },
  wide: { en: 'Brush size', ne: 'ब्रसको साइज' },
  undo: { en: 'Undo', ne: 'फिर्ता लेऊ' },
  how: { en: 'Choose one, then rub over the photo.', ne: 'एउटा छान, अनि फोटोमा रगड।' },
  tip: { en: 'Works best with one clear subject. The first use downloads about 9 MB, then it works offline.', ne: 'एउटा प्रस्ट मान्छे वा सामान भएको फोटोमा राम्रो चल्छ। पहिलो पटक करिब ९ MB डाउनलोड हुन्छ, त्यसपछि अफलाइन चल्छ।' },
  choose: { en: 'Choose a photo', ne: 'फोटो छान' },
  another: { en: 'Choose another photo', ne: 'अर्को फोटो छान' },
  save: { en: 'Save photo', ne: 'फोटो सेभ गर' },
  share: { en: 'Share photo', ne: 'फोटो पठाऊ' },
  alt: { en: 'Photo without its background', ne: 'ब्याकग्राउन्ड हटाएको फोटो' },
  private: { en: 'Your photo stays on this device.', ne: 'फोटो यही डिभाइसमा रहन्छ।' },
} satisfies Record<string, Localized>;
type Choice = 'clear' | 'white' | 'blue' | 'red' | 'own';
const COLOURS: Partial<Record<Choice, string>> = { white: '#ffffff', blue: '#003893', red: '#dc143c' };
const MAX_SIDE = 2400;

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number];

async function open(file: Blob, engines: EngineRunner): Promise<ImageData> {
  const photo = await openPhoto(file, engines);
  const scale = Math.min(1, MAX_SIDE / Math.max(photo.width, photo.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(photo.width * scale));
  canvas.height = Math.max(1, Math.round(photo.height * scale));
  const paper = canvas.getContext('2d', { willReadFrequently: true })!;
  paper.imageSmoothingQuality = 'high';
  paper.drawImage(photo, 0, 0, canvas.width, canvas.height);
  photo.close();
  return paper.getImageData(0, 0, canvas.width, canvas.height);
}

export function View({ slots, opened, made, ctx, lang, say }: ToolViewProps) {
  const choice = useSignal<Choice>((slots.background as Choice | undefined) ?? 'clear');
  const own = useSignal('#8fb8ff');
  const cut = useSignal<{ name: string; photo: ImageData; solid: Uint8ClampedArray } | null>(null);
  const result = useSignal<{ file: File; url: string } | null>(null);
  const busy = useSignal(false);
  const used = useSignal(false);
  const tool = useSignal<Brush | null>(null), wide = useSignal(40);
  /** The cut-outs before each stroke. */
  const past = useSignal<Uint8ClampedArray[]>([]);
  const job = useRef(new AbortController());

  const clear = () => {
    if (result.value) URL.revokeObjectURL(result.value.url);
    result.value = null;
  };
  useEffect(() => () => {
    job.current.abort();
    clear();
  }, []);

  // A new colour only redraws: the model does not run again.
  useEffect(() => {
    if (!cut.value) return;
    const { name, photo, solid } = cut.value;
    const paint = new AbortController();
    const colour = choice.value === 'own' ? own.value : COLOURS[choice.value];
    const format = colour ? 'image/jpeg' : 'image/png';
    const image = new ImageData(place(photo, solid, colour ? rgb(colour) : null), photo.width, photo.height);
    ctx.engines.run('image-codec', { image, format, quality: 92 }, paint.signal).then(({ value }) => {
      if (paint.signal.aborted) return;
      clear();
      const file = new File([value], `${name}-cutout.${colour ? 'jpg' : 'png'}`, { type: format });
      result.value = { file, url: URL.createObjectURL(file) };
      made?.([file]);
    }).catch((error) => {
      if (paint.signal.aborted) return;
      console.error(error);
      say('photo-broken');
    });
    return () => paint.abort();
  }, [cut.value, choice.value, own.value]);

  async function choose() {
    const [file] = await ctx.platform.files.pick({ accept: PHOTO_TYPES });
    if (file) await take(file);
  }
  useEffect(() => { if (opened?.[0]) void take(opened[0]); }, []);

  async function take(file: File) {
    job.current.abort();
    const { signal } = (job.current = new AbortController());
    clear();
    [cut.value, busy.value, used.value, past.value, tool.value] = [null, true, true, [], null];
    say('photo-working');
    try {
      const photo = await open(file, ctx.engines).catch(() => null);
      if (signal.aborted) return;
      if (!photo) return say('photo-unreadable');
      const { value } = await ctx.engines.run('cutout', { image: photo }, signal);
      if (signal.aborted) return;
      const solid = refineMask(photo, value);
      const share = kept(solid);
      if (share < 0.01) return say('cutout-none');
      cut.value = { name: file.name.replace(/\.[^.]+$/, ''), photo, solid };
      say(share > 0.97 ? 'cutout-all' : 'cutout-done');
    } catch (error) {
      if (signal.aborted) return;
      console.error(error);
      say('engine-failed');
    } finally {
      if (!signal.aborted) busy.value = false;
    }
  }

  const redo = (solid: Uint8ClampedArray) => { cut.value = { ...cut.value!, solid }; };
  const shown = result.value, colour = choice.value === 'own' ? own.value : COLOURS[choice.value];
  const controls = (
    <>
      {cut.value && (
        <>
          <h2>{TEXT.fix[lang]}</h2>
          <div class="shapes" role="group" aria-label={TEXT.fix[lang]}>
            {([['erase', EraseIcon], ['back', BrushIcon]] as const).map(([b, Icon]) => <button key={b} type="button" aria-pressed={tool.value === b} onClick={() => (tool.value = tool.value === b ? null : b)}><Icon size={20} />{TEXT[b][lang]}</button>)}
            <button type="button" disabled={!past.value.length} onClick={() => { redo(past.value.at(-1)!); past.value = past.value.slice(0, -1); }}><UndoIcon size={20} />{TEXT.undo[lang]}</button>
          </div>
          {tool.value ? (
            <label class="dial">
              <span>{TEXT.wide[lang]}</span>
              <input type="range" min={8} max={140} value={wide.value} onInput={(e) => (wide.value = Number(e.currentTarget.value))} />
            </label>
          ) : <p class="note">{TEXT.how[lang]}</p>}
        </>
      )}
      <div class="fields">
        <label class="field">
          <span>{TEXT.background[lang]}</span>
          <select value={choice.value} onChange={(e) => (choice.value = e.currentTarget.value as Choice)}>
            {(['clear', 'white', 'blue', 'red', 'own'] as const).map((c) => <option key={c} value={c}>{TEXT[c][lang]}</option>)}
          </select>
        </label>
        {choice.value === 'own' && (
          <label class="field">
            <span>{TEXT.colour[lang]}</span>
            <input type="color" value={own.value} onChange={(e) => (own.value = e.currentTarget.value)} />
          </label>
        )}
      </div>
      {!used.value && <p class="note">{TEXT.tip[lang]}</p>}
      <div class="actions">
        {shown && <button class="main" onClick={() => ctx.platform.files.save(shown.file)}><DownloadIcon />{TEXT.save[lang]}</button>}
        {shown && ctx.platform.share && <button onClick={() => ctx.platform.share!([shown.file])}><ShareIcon />{TEXT.share[lang]}</button>}
        <button class={shown ? '' : 'main'} disabled={busy.value} onClick={choose}><PhotoIcon />{(used.value ? TEXT.another : TEXT.choose)[lang]}</button>
      </div>
      <p class="note">{TEXT.private[lang]}</p>
    </>
  );
  if (!cut.value) return <>{busy.value && <progress />}{controls}</>;
  const { photo, solid } = cut.value, aspect = photo.width / photo.height;
  return (
    <div class="studio">
      <figure class="photo stage clear">
        <div class="sight" style={{ aspectRatio: String(aspect), width: `min(100%, calc(var(--tall) * ${aspect}))` }}>
          {tool.value
            ? <Paint photo={photo} solid={solid} colour={colour && tool.value === 'erase' ? rgb(colour) : null} brush={tool.value} wide={wide.value} label={TEXT.fix[lang]} onDone={(next) => { past.value = [...past.value, solid].slice(-10); redo(next); }} />
            : shown && <img src={shown.url} alt={TEXT.alt[lang]} />}
        </div>
      </figure>
      <div class="panel">{controls}</div>
    </div>
  );
}
