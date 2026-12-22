import { useSignal } from '@preact/signals';
import { useEffect, useMemo } from 'preact/hooks';
import { fileKind, type FileKind, type Localized } from '@badda/core';
import { AddFileIcon, CloseIcon, DownloadIcon, SendIcon } from '@badda/ui';
import { SpeakButton, SpeakPanel, stopListening } from './speak';
import * as app from './state';
import { T } from './strings';

const t = (text: Localized) => text[app.lang.value];
/** What the file picker offers: every kind that some tool here can open. */
const ACCEPT: Record<FileKind, string> = { photo: 'image/*,.heic,.heif', pdf: '.pdf,application/pdf', table: '.csv,.tsv', text: '.txt', office: '.docx,.xlsx,.pptx' };
const accept = [...new Set(app.tools.flatMap((tool) => tool.opens ?? []))].map((kind) => ACCEPT[kind]).join();
const size = (bytes: number) => (bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))}\u00a0KB` : `${(bytes / 1024 / 1024).toFixed(1)}\u00a0MB`);

/** Requests that need no file. Pressing one asks it. */
const WORDS = ['mind map banau', '8 aana lai ropani ma', '5000 ko 13% kati'];

function Attached({ file }: { file: File }) {
  // Phones' HEIC photos have no preview in most browsers. Then only the name shows.
  const url = useMemo(() => (fileKind(file) === 'photo' ? URL.createObjectURL(file) : null), [file]), plain = useSignal(!url);
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
  return (
    <li>
      {plain.value ? <span class="end">{/\.([a-z0-9]{1,4})$/i.exec(file.name)?.[1] ?? ''}</span> : <img src={url!} alt="" onError={() => (plain.value = true)} />}
      <span class="name">{file.name}<small>{size(file.size)}</small></span>
      {app.results.value.includes(file) && <button type="button" class="keep" aria-label={t(T.keep).replace('{name}', file.name)} onClick={() => void app.platform.files.save(file)}><DownloadIcon size={20} /></button>}
      <button type="button" aria-label={t(T.remove).replace('{name}', file.name)} onClick={() => (app.desk.value = app.desk.value.filter((f) => f !== file))}><CloseIcon size={18} /></button>
    </li>
  );
}

/** Where everything starts: words, voice and files. `docked` is the one that stays under a result, for the next request. */
export function Box({ docked }: { docked?: boolean }) {
  const text = useSignal(''), files = app.desk.value, here = app.path.value.split('/')[2];
  useEffect(() => stopListening, []);
  const pick = async () => app.attach(await app.platform.files.pick({ accept, multiple: true }));
  const actions = files.length ? app.quicks(files).filter((q) => !docked || q.tool.id !== here).slice(0, 6) : [];
  const starts = docked || files.length ? [] : app.tools.flatMap((tool) => (tool.quick ?? []).filter((q) => q.home).map((action) => ({ tool, action })));

  /** With no file yet, a file request first asks for one. */
  async function begin(quick: app.Quick) {
    const kinds = quick.action.kinds ?? quick.tool.opens ?? [];
    const got = await app.platform.files.pick({ accept: kinds.map((k) => ACCEPT[k]).join(), multiple: !!quick.tool.opensMany });
    if (!got.length) return;
    app.desk.value = got;
    app.runQuick(quick);
  }
  const chips = (list: app.Quick[], run: (q: app.Quick) => void) => list.map((q) => <button key={q.tool.id + q.action.say} type="button" onClick={() => run(q)}><q.tool.icon size={20} />{t(q.action.label)}</button>);

  const offers = files.length > 0 && !app.able(files).length ? <p class="problem">{t(T.cannotOpen)}</p> : actions.length > 0 && <div class="chips">{chips(actions, app.runQuick)}</div>;

  return (
    <div class={docked ? 'box docked' : 'box'}>
      {files.length > 0 && <ul class="desk" aria-label={t(T.attached)}>{files.map((f, i) => <Attached key={`${i}${f.name}${f.lastModified}`} file={f} />)}</ul>}
      {docked && offers}
      <form onSubmit={(e) => {
        e.preventDefault();
        stopListening();
        if (!text.value.trim()) return files.length ? app.say('files-opened') : undefined;
        void app.submit(text.value);
        text.value = '';
      }}>
        <button type="button" class="add" aria-label={t(T.attach)} title={t(T.attach)} onClick={() => void pick()}><AddFileIcon size={22} /></button>
        <input
          type="text" enterKeyHint="go" autocomplete="off" aria-label={t(docked ? T.next : T.ask)} placeholder={t(files.length && !docked ? T.hintFile : docked ? T.hintNext : T.hint)}
          value={text.value} onInput={(e) => (text.value = e.currentTarget.value)}
        />
        <SpeakButton text={text} />
        <button aria-label={t(T.send)}><SendIcon /></button>
      </form>
      <SpeakPanel text={text} />
      {!docked && offers}
      {!docked && !files.length && <p class="takes">{t(T.takes)}</p>}
      {starts.length > 0 && (
        <div class="chips" role="group" aria-label={t(T.tryThis)}>
          {chips(starts, (q) => void begin(q))}
          {WORDS.map((words) => <button key={words} type="button" onClick={() => void app.submit(words)}>{words}</button>)}
        </div>
      )}
    </div>
  );
}

/** Files can be dropped or pasted on any page, not only on the box. */
export function DropZone() {
  const over = useSignal(false);
  useEffect(() => {
    const has = (e: DragEvent) => !!e.dataTransfer?.types.includes('Files');
    let depth = 0;
    const listen: [keyof WindowEventMap, (e: never) => void][] = [
      ['dragenter', (e: DragEvent) => { if (has(e)) { e.preventDefault(); depth++; over.value = true; } }],
      ['dragover', (e: DragEvent) => { if (has(e)) e.preventDefault(); }],
      ['dragleave', (e: DragEvent) => { if (has(e) && --depth <= 0) { depth = 0; over.value = false; } }],
      ['drop', (e: DragEvent) => { if (!has(e)) return; e.preventDefault(); depth = 0; over.value = false; app.attach([...e.dataTransfer!.files]); }],
      // Text goes where the cursor is, as always. Only files are caught.
      ['paste', (e: ClipboardEvent) => { const files = [...(e.clipboardData?.files ?? [])]; if (files.length) { e.preventDefault(); app.attach(files); } }],
    ];
    listen.forEach(([name, take]) => addEventListener(name, take as EventListener));
    return () => listen.forEach(([name, take]) => removeEventListener(name, take as EventListener));
  }, []);
  return over.value ? <div class="drop" aria-hidden="true"><p>{t(T.drop)}</p></div> : null;
}
