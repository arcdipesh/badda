import { useSignal } from '@preact/signals';
import { useEffect, useRef } from 'preact/hooks';
import { PHOTO_TYPES, openPhoto, type EngineRunner, type Localized, type OcrLanguage, type ToolViewProps } from '@badda/core';
import { CopyIcon, DoneIcon, PhotoIcon } from '@badda/ui';

const TEXT = {
  language: { en: 'Language in the photo', ne: 'फोटोमा भएको भाषा' },
  both: { en: 'Nepali and English', ne: 'नेपाली र अंग्रेजी' },
  eng: { en: 'English only', ne: 'अंग्रेजी मात्र' },
  nep: { en: 'Nepali only', ne: 'नेपाली मात्र' },
  tip: { en: 'Works best on printed text in a sharp, straight photo. The first use downloads about 9 MB, then it works offline.', ne: 'छापिएको अक्षर, सफा र सिधा फोटोमा राम्रो चल्छ। पहिलो पटक करिब ९ MB डाउनलोड हुन्छ, त्यसपछि अफलाइन चल्छ।' },
  choose: { en: 'Choose a photo', ne: 'फोटो छान' },
  another: { en: 'Choose another photo', ne: 'अर्को फोटो छान' },
  found: { en: 'Text', ne: 'अक्षर' },
  qr: { en: 'QR code', ne: 'QR कोड' },
  copy: { en: 'Copy text', ne: 'कपी गर' },
  copied: { en: 'Copied', ne: 'कपी भयो' },
  open: { en: 'Open link', ne: 'लिङ्क खोल' },
  check: { en: 'Check it against the photo. Some letters may be wrong.', ne: 'फोटोसँग दाँजेर हेर। केही अक्षर बिग्रिएको हुन सक्छ।' },
  private: { en: 'Your photo stays on this device.', ne: 'फोटो यही डिभाइसमा रहन्छ।' },
} satisfies Record<string, Localized>;
const CHOICES: Record<string, OcrLanguage[]> = { both: ['nep', 'eng'], eng: ['eng'], nep: ['nep'] };

/** Tesseract reads letters best at about 30 pixels tall, so small photos are enlarged and huge ones reduced. */
async function prepare(file: Blob, engines: EngineRunner) {
  const photo = await openPhoto(file, engines);
  const longest = Math.max(photo.width, photo.height);
  const scale = longest > 2600 ? 2600 / longest : longest < 1300 ? Math.min(2, 1300 / longest) : 1;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(photo.width * scale);
  canvas.height = Math.round(photo.height * scale);
  const paper = canvas.getContext('2d', { willReadFrequently: true })!;
  paper.fillStyle = '#fff';
  paper.fillRect(0, 0, canvas.width, canvas.height);
  paper.imageSmoothingQuality = 'high';
  paper.drawImage(photo, 0, 0, canvas.width, canvas.height);
  photo.close();
  const image = paper.getImageData(0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('no image'))), 'image/png'));
  return { image, blob };
}

export function View({ slots, opened, made, ctx, lang, say }: ToolViewProps) {
  const language = useSignal(String(slots.languages ?? 'both'));
  const text = useSignal<string | null>(null);
  const qr = useSignal<string | null>(null);
  const progress = useSignal<number | null>(null);
  const copied = useSignal(false);
  const used = useSignal(false);
  const job = useRef<AbortController | null>(null);
  useEffect(() => () => job.current?.abort(), []);

  async function choose() {
    const [file] = await ctx.platform.files.pick({ accept: PHOTO_TYPES });
    if (file) await take(file);
  }
  useEffect(() => { if (opened?.[0]) void take(opened[0]); }, []);

  async function take(file: File) {
    job.current?.abort();
    const mine = (job.current = new AbortController());
    [text.value, qr.value, copied.value, used.value, progress.value] = [null, null, false, true, 0];
    say('photo-working');
    try {
      const ready = await prepare(file, ctx.engines).catch(() => null);
      if (!ready) return say('photo-unreadable');
      const code = (await ctx.engines.run('qr', { image: ready.image }, mine.signal)).value;
      if (mine.signal.aborted) return;
      if (code) {
        qr.value = code;
        return say('text-qr');
      }
      const { value } = await ctx.engines.run('ocr', {
        image: ready.blob, languages: CHOICES[language.value]!, onProgress: (done) => mine.signal.aborted || (progress.value = done),
      }, mine.signal);
      if (mine.signal.aborted) return;
      if (value.text) {
        text.value = value.text;
        hand(file.name);
      }
      say(value.text ? 'text-done' : 'text-none');
    } catch (error) {
      if (mine.signal.aborted) return;
      console.error(error);
      say('engine-failed');
    } finally {
      if (job.current === mine) progress.value = null;
    }
  }

  /** The text goes into the box, so the next request can be about it. */
  const from = useRef('');
  function hand(name = from.current) {
    from.current = name;
    made?.([new File([text.value ?? ''], `${name.replace(/\.[^.]+$/, '')}.txt`, { type: 'text/plain' })]);
  }

  async function copy() {
    await ctx.platform.copy(qr.value ?? text.value ?? '');
    copied.value = true;
  }

  const busy = progress.value !== null;
  const has = qr.value !== null || text.value !== null;
  const link = qr.value && /^https?:\/\//i.test(qr.value) ? qr.value : null;
  return (
    <>
      <div class="fields">
        <label class="field">
          <span>{TEXT.language[lang]}</span>
          <select value={language.value} disabled={busy} onChange={(e) => (language.value = e.currentTarget.value)}>
            {(['both', 'nep', 'eng'] as const).map((k) => <option key={k} value={k}>{TEXT[k][lang]}</option>)}
          </select>
        </label>
      </div>
      {!has && <p class="note">{TEXT.tip[lang]}</p>}
      {busy && <progress value={progress.value || undefined} />}
      {qr.value !== null && <><h2>{TEXT.qr[lang]}</h2><p class="found">{qr.value}</p></>}
      {text.value !== null && (
        <label class="field">
          <span>{TEXT.found[lang]}</span>
          <textarea rows={12} value={text.value} onInput={(e) => { text.value = e.currentTarget.value; copied.value = false; }} onChange={() => hand()} />
        </label>
      )}
      {text.value !== null && <p class="note">{TEXT.check[lang]}</p>}
      <div class="actions">
        {has && <button class="main" onClick={copy}>{copied.value ? <DoneIcon /> : <CopyIcon />}{(copied.value ? TEXT.copied : TEXT.copy)[lang]}</button>}
        {link && <a class="button" href={link} target="_blank" rel="noopener noreferrer">{TEXT.open[lang]}</a>}
        <button class={has ? '' : 'main'} disabled={busy} onClick={choose}><PhotoIcon />{(used.value ? TEXT.another : TEXT.choose)[lang]}</button>
      </div>
      <p class="note">{TEXT.private[lang]}</p>
    </>
  );
}
