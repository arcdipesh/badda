import { useSignal } from '@preact/signals';
import { useEffect, useRef } from 'preact/hooks';
import { PHOTO_TYPES, type Corner, type Localized, type ToolViewProps } from '@badda/core';
import { AddFileIcon, BackIcon, CameraIcon, CloseIcon, DeleteIcon, DoneIcon, DownloadIcon, PagesToImagesIcon, PhotoIcon, RotateIcon, ShareIcon } from '@badda/ui';
import { Corners } from './corners';
import type { Look } from './look';
import { WHOLE, findPage, makePage, makePdf, type Page } from './run';

const TEXT = {
  look: { en: 'Look', ne: 'रूप' },
  clean: { en: 'Clean colour', ne: 'सफा रङ' },
  print: { en: 'Black and white', ne: 'कालो र सेतो' },
  photo: { en: 'As in the photo', ne: 'फोटो जस्तै' },
  take: { en: 'Take a photo', ne: 'फोटो खिच' },
  choose: { en: 'Choose photos', ne: 'फोटोहरू छान' },
  add: { en: 'Take next page', ne: 'अर्को पेज खिच' },
  use: { en: 'Use this page', ne: 'यो पेज राख' },
  whole: { en: 'Whole photo', ne: 'पूरै फोटो' },
  cancel: { en: 'Cancel', ne: 'रद्द गर' },
  save: { en: 'Save PDF', ne: 'PDF सेभ गर' },
  photos: { en: 'Save as photos', ne: 'फोटोमा सेभ गर' },
  share: { en: 'Share PDF', ne: 'PDF पठाऊ' },
  page: { en: 'Page {n}', ne: 'पेज {n}' },
  edit: { en: 'Change the corners of page {n}', ne: 'पेज {n} को कुना मिलाऊ' },
  turn: { en: 'Turn page {n}', ne: 'पेज {n} घुमाऊ' },
  earlier: { en: 'Move page {n} earlier', ne: 'पेज {n} अगाडि सार' },
  remove: { en: 'Remove page {n}', ne: 'पेज {n} हटाऊ' },
  tip: { en: 'Lay the paper flat, on something darker if you can, and fit all four corners in the photo.', ne: 'कागज सिधा राख, सके गाढा रङको सतहमा, र चारै कुना फोटोमा अटाऊ।' },
  private: { en: 'Your papers stay on this device.', ne: 'कागजात यही डिभाइसमा रहन्छन्।' },
} satisfies Record<string, Localized>;

interface Edit { file: File; url: string; width: number; height: number; /** The page being changed, or null for a new one. */ page: Page | null }

export function View({ slots, opened, made, ctx, lang, say }: ToolViewProps) {
  const look = useSignal<Look>(slots.look === 'print' ? 'print' : 'clean');
  const pages = useSignal<Page[]>([]);
  const edit = useSignal<Edit | null>(null);
  const corners = useSignal<Corner[]>(WHOLE);
  const queue = useSignal<File[]>([]);
  const busy = useSignal(false);
  const pdf = useSignal<File | null>(null);
  const job = useRef(new AbortController());
  const id = useRef(0);

  useEffect(() => () => {
    job.current.abort();
    pages.value.forEach((p) => URL.revokeObjectURL(p.url));
    if (edit.value) URL.revokeObjectURL(edit.value.url);
  }, []);

  // Keep the PDF ready, so saving and sharing happen right on the tap.
  useEffect(() => {
    pdf.value = null;
    if (!pages.value.length) return;
    const mine = new AbortController();
    makePdf(pages.value, ctx, mine.signal).then((file) => { if (!mine.signal.aborted) { pdf.value = file; made?.([file]); } }, (error) => mine.signal.aborted || broken(error));
    return () => mine.abort();
  }, [pages.value]);

  const broken = (error: unknown) => {
    console.error(error);
    say('photo-broken');
  };
  const named = (text: Localized, n: number) => text[lang].replace('{n}', String(n));

  /** Runs one job at a time, so a double tap does nothing, and always gives the buttons back. */
  async function during(work: (signal: AbortSignal) => Promise<void>): Promise<boolean> {
    const { signal } = job.current;
    if (busy.value) return false;
    busy.value = true;
    let worked = false;
    try {
      await work(signal);
      worked = true;
    } catch (error) {
      if (!signal.aborted) broken(error);
    } finally {
      if (!signal.aborted) busy.value = false;
    }
    return worked && !signal.aborted;
  }

  async function open(file: File, page: Page | null) {
    say('photo-working');
    await during(async (signal) => {
      const found = await findPage(file, ctx, signal).catch((error) => {
        if (!signal.aborted) console.error(error);
        return null;
      });
      if (signal.aborted) return found ? URL.revokeObjectURL(found.url) : undefined;
      if (!found) {
        say('photo-unreadable');
        return;
      }
      edit.value = { file, url: found.url, width: found.width, height: found.height, page };
      corners.value = page?.corners ?? found.corners;
      say(page ? 'scan-adjust' : found.sure ? 'scan-found' : 'scan-lost');
    });
  }

  function close() {
    if (edit.value) URL.revokeObjectURL(edit.value.url);
    edit.value = null;
    const [next, ...rest] = queue.value;
    queue.value = rest;
    if (next) void open(next, null);
  }

  async function add(camera: boolean) {
    await take(await ctx.platform.files.pick({ accept: PHOTO_TYPES, multiple: !camera, camera }));
  }
  useEffect(() => { if (opened) void take(opened); }, []);

  async function take(files: File[]) {
    if (!files.length) return;
    queue.value = files.slice(1);
    await open(files[0]!, null);
  }

  async function use() {
    const worked = await during(async (signal) => {
      const { file, page } = edit.value!;
      const page_ = await makePage({ id: page?.id ?? ++id.current, file, corners: corners.value, turns: page?.turns ?? 0 }, look.value, ctx, signal);
      if (signal.aborted) return;
      if (page) URL.revokeObjectURL(page.url);
      pages.value = page ? pages.value.map((p) => (p.id === page.id ? page_ : p)) : [...pages.value, page_];
      say('scan-added');
    });
    if (worked) close();
  }

  const redo = (change: (page: Page) => Page | null) => during(async (signal) => {
    const list: Page[] = [];
    for (const page of pages.value) {
      const wanted = change(page);
      list.push(wanted ? await makePage(wanted, look.value, ctx, signal) : page);
      if (signal.aborted) return;
    }
    pages.value.forEach((p) => list.some((q) => q.url === p.url) || URL.revokeObjectURL(p.url));
    pages.value = list;
  });

  const remove = (page: Page) => {
    URL.revokeObjectURL(page.url);
    pages.value = pages.value.filter((p) => p !== page);
  };
  const earlier = (at: number) => {
    const list = [...pages.value];
    [list[at - 1], list[at]] = [list[at]!, list[at - 1]!];
    pages.value = list;
  };
  async function savePhotos() {
    for (const [i, page] of pages.value.entries()) await ctx.platform.files.save(new File([page.jpeg], `scan-${i + 1}.jpg`, { type: 'image/jpeg' }));
  }

  if (edit.value) {
    const { url, width, height } = edit.value;
    return (
      <>
        <Corners url={url} width={width} height={height} corners={corners} lang={lang} />
        <div class="actions">
          <button class="main" disabled={busy.value} onClick={use}><DoneIcon />{TEXT.use[lang]}</button>
          <button disabled={busy.value} onClick={() => (corners.value = WHOLE)}><PhotoIcon />{TEXT.whole[lang]}</button>
          <button disabled={busy.value} onClick={close}><CloseIcon />{TEXT.cancel[lang]}</button>
        </div>
      </>
    );
  }

  const some = pages.value.length > 0;
  return (
    <>
      {some && (
        <>
          <ol class="sheets">
            {pages.value.map((page, i) => (
              <li key={page.id}>
                <button class="sheet" disabled={busy.value} aria-label={named(TEXT.edit, i + 1)} onClick={() => open(page.file, page)}><img src={page.url} alt="" /></button>
                <span>{named(TEXT.page, i + 1)}</span>
                <div class="row">
                  {i > 0 && <button disabled={busy.value} aria-label={named(TEXT.earlier, i + 1)} onClick={() => earlier(i)}><BackIcon /></button>}
                  <button disabled={busy.value} aria-label={named(TEXT.turn, i + 1)} onClick={() => redo((p) => (p === page ? { ...p, turns: p.turns + 1 } : null))}><RotateIcon /></button>
                  <button disabled={busy.value} aria-label={named(TEXT.remove, i + 1)} onClick={() => remove(page)}><DeleteIcon /></button>
                </div>
              </li>
            ))}
          </ol>
          <div class="fields">
            <label class="field">
              <span>{TEXT.look[lang]}</span>
              <select value={look.value} disabled={busy.value} onChange={(e) => { look.value = e.currentTarget.value as Look; void redo((p) => p); }}>
                {(['clean', 'print', 'photo'] as const).map((l) => <option key={l} value={l}>{TEXT[l][lang]}</option>)}
              </select>
            </label>
          </div>
        </>
      )}
      {busy.value && <progress />}
      <div class="actions">
        {some && <button class="main" disabled={busy.value || !pdf.value} onClick={() => ctx.platform.files.save(pdf.value!)}><DownloadIcon />{TEXT.save[lang]}</button>}
        <button class={some ? '' : 'main'} disabled={busy.value} onClick={() => add(true)}><CameraIcon />{(some ? TEXT.add : TEXT.take)[lang]}</button>
        <button disabled={busy.value} onClick={() => add(false)}><AddFileIcon />{TEXT.choose[lang]}</button>
        {some && ctx.platform.share && <button disabled={busy.value || !pdf.value} onClick={() => ctx.platform.share!([pdf.value!])}><ShareIcon />{TEXT.share[lang]}</button>}
        {some && <button disabled={busy.value} onClick={savePhotos}><PagesToImagesIcon />{TEXT.photos[lang]}</button>}
      </div>
      {!some && <p>{TEXT.tip[lang]}</p>}
      <p class="note">{TEXT.private[lang]}</p>
    </>
  );
}
