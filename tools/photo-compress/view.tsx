import { useSignal } from '@preact/signals';
import { useEffect, useRef } from 'preact/hooks';
import type { Localized, ToolViewProps } from '@badda/core';
import { TooSmallTarget, UnreadablePhoto, compress, type Compressed } from './run';

const TEXT = {
  limit: { en: 'Size limit in KB', ne: 'साइजको सीमा (KB)' },
  choose: { en: 'Choose a photo', ne: 'फोटो छान' },
  another: { en: 'Choose another photo', ne: 'अर्को फोटो छान' },
  again: { en: 'Compress again', ne: 'फेरि सानो बनाऊ' },
  save: { en: 'Save photo', ne: 'फोटो सेभ गर' },
  share: { en: 'Share photo', ne: 'फोटो पठाऊ' },
  bad: { en: 'Enter a limit of 5 KB or more.', ne: '५ KB वा त्योभन्दा बढी राख।' },
  private: { en: 'Your photo stays on this device.', ne: 'फोटो यही डिभाइसमा रहन्छ।' },
  size: { en: 'Dimensions', ne: 'नाप' },
  made: { en: 'Engine', ne: 'इन्जिन' },
  alt: { en: 'Compressed photo', ne: 'सानो बनाइएको फोटो' },
} satisfies Record<string, Localized>;

const show = (bytes: number) =>
  bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;

export function View({ slots, ctx, lang, say }: ToolViewProps) {
  const limit = useSignal(String(slots.kb ?? 200));
  const photo = useSignal<File | null>(null);
  const done = useSignal<{ file: File; url: string; info: Compressed } | null>(null);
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

  const kb = Number(limit.value);
  const ok = Number.isFinite(kb) && kb >= 5;

  async function work(file: File) {
    job.current?.abort();
    const mine = (job.current = new AbortController());
    clear();
    photo.value = file;
    if (file.size <= kb * 1024 && file.type === 'image/jpeg') {
      busy.value = false;
      return say('photo-small', { from: show(file.size) });
    }
    busy.value = true;
    say('photo-working');
    try {
      const info = await compress(file, kb * 1024, ctx.engines, mine.signal);
      if (mine.signal.aborted) return;
      const result = new File([info.value], `${file.name.replace(/\.[^.]+$/, '')}-small.jpg`, { type: 'image/jpeg' });
      done.value = { file: result, url: URL.createObjectURL(result), info };
      say('photo-done', { from: show(file.size), to: show(result.size) });
    } catch (error) {
      if (mine.signal.aborted) return;
      if (error instanceof UnreadablePhoto) {
        photo.value = null;
        say('photo-unreadable');
      } else {
        if (!(error instanceof TooSmallTarget)) console.error(error);
        say('photo-failed');
      }
    } finally {
      if (job.current === mine) busy.value = false;
    }
  }

  async function choose() {
    const [file] = await ctx.platform.files.pick({ accept: 'image/*' });
    if (file) await work(file);
  }

  const result = done.value;
  return (
    <>
      <div class="fields">
        <label class="field">
          <span>{TEXT.limit[lang]}</span>
          <input inputMode="numeric" value={limit.value} aria-invalid={!ok} onInput={(e) => (limit.value = e.currentTarget.value)} />
        </label>
      </div>
      {!ok && <p class="problem" role="alert">{TEXT.bad[lang]}</p>}
      {result && (
        <figure class="photo">
          <img src={result.url} alt={TEXT.alt[lang]} />
          <dl class="facts">
            <div><dt>{TEXT.size[lang]}</dt><dd>{result.info.width} × {result.info.height}</dd></div>
            <div><dt>{TEXT.made[lang]}</dt><dd>{result.info.engine.name}</dd></div>
          </dl>
        </figure>
      )}
      <div class="actions">
        {result && <button class="main" onClick={() => ctx.platform.files.save(result.file)}>{TEXT.save[lang]}</button>}
        {result && ctx.platform.share && <button onClick={() => ctx.platform.share!([result.file])}>{TEXT.share[lang]}</button>}
        {photo.value && <button disabled={busy.value || !ok} onClick={() => work(photo.value!)}>{TEXT.again[lang]}</button>}
        <button class={result ? '' : 'main'} disabled={busy.value || !ok} onClick={choose}>{(photo.value ? TEXT.another : TEXT.choose)[lang]}</button>
      </div>
      <p class="note">{TEXT.private[lang]}</p>
    </>
  );
}
