import { useSignal } from '@preact/signals';
import { useEffect, useRef } from 'preact/hooks';
import { fileKind, PHOTO_TYPES, type Localized, type ToolViewProps } from '@badda/core';
import { AddFileIcon, DoneIcon, ShareIcon } from '@badda/ui';
import { readPages, type Task } from './read';
import { Unreadable, countPages, joinPdfs, pagesToPhotos, photosToPdf, pickPages, shrinkPdf } from './run';

const TASKS: Record<Task, Localized> = {
  photos: { en: 'Photos to PDF', ne: 'फोटोबाट PDF' },
  join: { en: 'Join PDFs', ne: 'PDF जोड्ने' },
  pick: { en: 'Pick pages', ne: 'पेज छान्ने' },
  shrink: { en: 'Make smaller', ne: 'सानो बनाउने' },
  images: { en: 'Pages to photos', ne: 'पेजको फोटो' },
};
const TEXT = {
  task: { en: 'What to do', ne: 'के गर्ने' },
  photos: { en: 'Choose photos', ne: 'फोटोहरू छान' },
  pdf: { en: 'Choose a PDF', ne: 'PDF छान' },
  pdfs: { en: 'Choose PDFs', ne: 'PDF हरू छान' },
  more: { en: 'Add more', ne: 'अरू थप' },
  up: { en: 'Move up', ne: 'माथि सार' },
  remove: { en: 'Remove', ne: 'हटाऊ' },
  pages: { en: 'Pages, such as 1-3, 5', ne: 'पेज, जस्तै 1-3, 5' },
  of: { en: 'This PDF has {n} pages.', ne: 'यो PDF मा {n} पेज छन्।' },
  badPages: { en: 'Use page numbers from 1 to {n}, up to 30 for photos.', ne: '१ देखि {n} सम्मको पेज लेख, फोटोका लागि बढीमा ३० पेज।' },
  start: { en: 'Make it', ne: 'बनाऊ' },
  save: { en: 'Save', ne: 'सेभ गर' },
  share: { en: 'Share', ne: 'पठाऊ' },
  shrink: { en: 'Pages become pictures, so text can no longer be selected. Best for scans.', ne: 'पेजहरू फोटो बन्छन्, त्यसैले अक्षर छान्न मिल्दैन। स्क्यान गरेको PDF का लागि राम्रो।' },
  private: { en: 'Your files stay on this device.', ne: 'फाइल यही डिभाइसमा रहन्छन्।' },
} satisfies Record<string, Localized>;

/** One PDF is most often too big, several want joining, and photos want to become a PDF. */
const startWith = (opened?: File[]): Task => (opened?.some((f) => fileKind(f) === 'pdf') ? (opened.length > 1 ? 'join' : 'shrink') : 'photos');

const show = (bytes: number) => (bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))}\u00a0KB` : `${(bytes / 1024 / 1024).toFixed(1)}\u00a0MB`);

/** "Compress this" about photos, or "photos to PDF" about a PDF: the files decide. */
const suits = (task: unknown, files: File[]) => (task === 'photos') === !files.some((f) => fileKind(f) === 'pdf');

export function View({ slots, opened, made: handOver, ctx, lang, say }: ToolViewProps) {
  const task = useSignal((slots.task && (!opened || suits(slots.task, opened)) ? slots.task : startWith(opened)) as Task);
  /** Asked for by name with the files already there: no button needs pressing. Picking pages waits, unless the pages were named too. */
  const auto = useRef(!!opened && !!slots.task && (task.value !== 'pick' || !!slots.pages));
  const files = useSignal<File[]>([]);
  const count = useSignal(0);
  const pages = useSignal('');
  const results = useSignal<File[]>([]);
  const progress = useSignal<number | null>(null);
  const job = useRef(new AbortController());
  useEffect(() => () => job.current.abort(), []);

  const many = task.value === 'photos' || task.value === 'join';
  const paged = task.value === 'pick' || task.value === 'images';
  const chosen = paged && count.value ? readPages(pages.value, count.value) : null;
  const pagesOk = !paged || (!!chosen && (task.value === 'pick' || chosen.length <= 30));
  const busy = progress.value !== null;

  const reset = () => {
    job.current.abort();
    job.current = new AbortController();
    [files.value, results.value, count.value, progress.value] = [[], [], 0, null];
  };
  const explain = (error: unknown) => {
    if (job.current.signal.aborted) return;
    const reason = String(error);
    if (!(error instanceof Unreadable)) console.error(error);
    say(error instanceof Unreadable ? 'photo-unreadable' : /password|encrypt/i.test(reason) ? 'pdf-locked' : 'pdf-unreadable');
  };

  async function choose() {
    await take(await ctx.platform.files.pick({ accept: task.value === 'photos' ? PHOTO_TYPES : 'application/pdf,.pdf', multiple: many }));
  }
  useEffect(() => { if (opened) void take(opened); }, []);

  async function take(picked: File[]) {
    if (!picked.length) return;
    results.value = [];
    files.value = many ? [...files.value, ...picked] : picked;
    if (!paged) return;
    const { signal } = job.current;
    try {
      const n = await countPages(picked[0]!, ctx);
      if (signal.aborted) return;
      count.value = n;
      pages.value = slots.pages && picked === opened ? String(slots.pages) : n === 1 ? '1' : `1-${Math.min(n, 30)}`;
    } catch (error) {
      files.value = [];
      explain(error);
    }
  }

  async function start() {
    const { signal } = job.current;
    const [first] = files.value;
    const step = (done: number, total: number) => signal.aborted || (progress.value = done / total);
    const pdf = (bytes: Uint8Array, name: string) => [new File([bytes as BlobPart], name, { type: 'application/pdf' })];
    const base = first!.name.replace(/\.[^.]+$/, '');
    results.value = [];
    progress.value = 0;
    say('photo-working');
    try {
      let made: File[];
      if (task.value === 'photos') made = pdf(await photosToPdf(files.value, ctx, step, signal), `${base}.pdf`);
      else if (task.value === 'join') made = pdf(await joinPdfs(files.value, ctx, signal), `${base}-joined.pdf`);
      else if (task.value === 'pick') made = pdf(await pickPages(first!, chosen!, ctx, signal), `${base}-pages.pdf`);
      else if (task.value === 'shrink') made = pdf(await shrinkPdf(first!, ctx, step, signal), `${base}-small.pdf`);
      else made = await pagesToPhotos(first!, chosen!, ctx, step, signal);
      if (signal.aborted) return;
      if (task.value === 'shrink' && made[0]!.size >= first!.size) return say('pdf-no-smaller', { from: show(first!.size) });
      results.value = made;
      handOver?.(made);
      if (task.value === 'shrink') say('photo-done', { from: show(first!.size), to: show(made[0]!.size) });
      else say('pdf-done');
    } catch (error) {
      explain(error);
    } finally {
      if (!signal.aborted) progress.value = null;
    }
  }

  const label = task.value === 'photos' ? TEXT.photos : task.value === 'join' ? TEXT.pdfs : TEXT.pdf;
  const ready = files.value.length >= (task.value === 'join' ? 2 : 1) && pagesOk;
  useEffect(() => {
    if (!auto.current || !ready || busy) return;
    auto.current = false;
    void start();
  });
  const fill = (text: Localized) => text[lang].replace('{n}', String(count.value));
  return (
    <>
      <div class="fields">
        <label class="field">
          <span>{TEXT.task[lang]}</span>
          <select value={task.value} onChange={(e) => { reset(); task.value = e.currentTarget.value as Task; }}>
            {(Object.keys(TASKS) as Task[]).map((k) => <option key={k} value={k}>{TASKS[k][lang]}</option>)}
          </select>
        </label>
        {paged && count.value > 0 && (
          <label class="field">
            <span>{TEXT.pages[lang]}</span>
            <input type="text" inputMode="text" value={pages.value} aria-invalid={!pagesOk} onInput={(e) => { pages.value = e.currentTarget.value; results.value = []; }} />
          </label>
        )}
      </div>
      {task.value === 'shrink' && <p class="note">{TEXT.shrink[lang]}</p>}
      {paged && count.value > 0 && (pagesOk ? <p class="note">{fill(TEXT.of)}</p> : <p class="problem" role="alert">{fill(TEXT.badPages)}</p>)}
      {files.value.length > 0 && (
        <ol class="files">
          {files.value.map((file, i) => (
            <li key={`${file.name}-${i}`}>
              <span>{file.name} <small>{show(file.size)}</small></span>
              {many && !busy && (
                <span class="row">
                  {i > 0 && <button class="plain" onClick={() => { const list = [...files.value]; [list[i - 1], list[i]] = [list[i]!, list[i - 1]!]; files.value = list; results.value = []; }}>{TEXT.up[lang]}</button>}
                  <button class="plain" onClick={() => { files.value = files.value.filter((_, k) => k !== i); results.value = []; }}>{TEXT.remove[lang]}</button>
                </span>
              )}
            </li>
          ))}
        </ol>
      )}
      {busy && <progress value={progress.value || undefined} />}
      {results.value.length > 0 && (
        <ul class="files done">
          {results.value.map((file) => (
            <li key={file.name}>
              <span>{file.name} <small>{show(file.size)}</small></span>
              <button class="plain" onClick={() => ctx.platform.files.save(file)}>{TEXT.save[lang]}</button>
            </li>
          ))}
        </ul>
      )}
      <div class="actions">
        {results.value.length > 0 && ctx.platform.share && <button onClick={() => ctx.platform.share!(results.value)}><ShareIcon />{TEXT.share[lang]}</button>}
        {files.value.length > 0 && !results.value.length && <button class="main" disabled={busy || !ready} onClick={start}><DoneIcon />{TEXT.start[lang]}</button>}
        <button class={files.value.length ? '' : 'main'} disabled={busy} onClick={choose}><AddFileIcon />{(many && files.value.length ? TEXT.more : label)[lang]}</button>
      </div>
      <p class="note">{TEXT.private[lang]}</p>
    </>
  );
}
