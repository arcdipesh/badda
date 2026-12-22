import { signal, useSignal } from '@preact/signals';
import { useEffect } from 'preact/hooks';
import type { Localized, Tool, ToolManifest } from '@badda/core';
import { registerSW } from 'virtual:pwa-register';
import * as app from './state';
import { T } from './strings';

const t = (text: Localized) => text[app.lang.value];

const updateReady = signal(false);
const applyUpdate = registerSW({ onNeedRefresh: () => (updateReady.value = true) });

export function App() {
  const path = app.path.value;
  const tool = path.startsWith('/t/') ? app.registry.get(path.slice(3)) : undefined;
  return (
    <>
      <header class="bar">
        <a class="name" href="#/">Badda</a>
        <nav>
          <button class="plain" lang={app.lang.value === 'en' ? 'ne' : 'en'} onClick={() => (app.lang.value = app.lang.value === 'en' ? 'ne' : 'en')}>
            {t(T.otherLanguage)}
          </button>
          <a href="#/settings">{t(T.settings)}</a>
        </nav>
      </header>
      {updateReady.value && (
        <p class="update" role="status">{t(T.update)} <button onClick={() => applyUpdate(true)}>{t(T.reload)}</button></p>
      )}
      <main>
        {path === '/' ? <Home /> : path === '/settings' ? <Settings /> : tool ? <ToolPage key={tool.id} tool={tool} /> : <Missing />}
      </main>
    </>
  );
}

/** Tools whose first example is shown under the box. */
const SUGGESTED = app.tools.slice(0, 3).map((tool) => tool.id);

/** Everything Badda says comes out of this bubble. */
function Bubble({ big }: { big?: boolean }) {
  const text = useSignal('');
  return (
    <section class={big ? 'bubble big' : 'bubble'}>
      <p class="line" role="status">{app.spoken.value}</p>
      <form
        class="ask"
        onSubmit={(e) => {
          e.preventDefault();
          void app.submit(text.value);
        }}
      >
        <input
          type="text" enterKeyHint="go" autocomplete="off" aria-label={t(T.ask)} placeholder={t(T.ask)}
          value={text.value} onInput={(e) => (text.value = e.currentTarget.value)}
        />
        <button>{t(T.go)}</button>
      </form>
      {app.choices.value ? (
        <div class="picks">
          {app.choices.value.map((c) => <button key={c.id} onClick={() => app.pickChoice(c)}>{t(c.title)}</button>)}
        </div>
      ) : big && (
        <div class="picks">
          {SUGGESTED.map((id) => app.registry.get(id)!).map((c) => (
            <button key={c.id} onClick={() => { text.value = c.examples[0]!; void app.submit(c.examples[0]!); }}>{c.examples[0]}</button>
          ))}
        </div>
      )}
    </section>
  );
}

function Home() {
  return (
    <>
      <Bubble big />
      <h1>{t(T.tools)}</h1>
      <ul class="tools">
        {app.tools.map((tool) => (
          <li key={tool.id}>
            <a href={`#/t/${tool.id}`}><strong>{t(tool.title)}</strong><span>{t(tool.summary)}</span></a>
          </li>
        ))}
      </ul>
      {app.recent.value.length > 0 && (
        <>
          <h1>{t(T.recent)}</h1>
          <div class="actions">
            {app.recent.value.map((r) => <button key={r} onClick={() => app.submit(r)}>{r}</button>)}
            <button class="plain" onClick={() => app.setRecent([])}>{t(T.clear)}</button>
          </div>
        </>
      )}
    </>
  );
}

function ToolPage({ tool }: { tool: ToolManifest }) {
  const loaded = useSignal<Tool | null>(null);
  const failed = useSignal(false);
  const load = () => {
    failed.value = false;
    tool.load().then((m) => (loaded.value = m), () => (failed.value = true));
  };
  useEffect(() => {
    load();
    return () => void app.engines.release(tool.engines);
  }, []);
  const View = loaded.value?.View;
  return (
    <>
      <Bubble />
      <h1>{t(tool.title)}</h1>
      {failed.value && <p class="problem" role="alert">{t(T.failed)} <button onClick={load}>{t(T.retry)}</button></p>}
      {View && (
        <View
          key={app.request.value} slots={app.slots.value} lang={app.lang.value} say={app.say}
          ctx={{ engines: app.engines, platform: app.platform }}
        />
      )}
    </>
  );
}

function Settings() {
  const { platform, engines } = app;
  const canInstall = useSignal(platform.install.prompt());
  useEffect(() => platform.install.onChange(() => (canInstall.value = platform.install.prompt())), []);
  return (
    <>
      <h1>{t(T.settings)}</h1>
      <div class="fields">
        <label class="field">
          <span>{t(T.language)}</span>
          <select value={app.lang.value} onChange={(e) => (app.lang.value = e.currentTarget.value === 'ne' ? 'ne' : 'en')}>
            <option value="en">English</option>
            <option value="ne">नेपाली</option>
          </select>
        </label>
      </div>
      <h2>{t(T.install)}</h2>
      {platform.device.standalone ? <p>{t(T.installed)}</p>
        : canInstall.value ? <div class="actions"><button class="main" onClick={() => canInstall.value?.()}>{t(T.install)}</button></div>
        : <p>{t(platform.device.kind === 'ios' ? T.installIos : T.installOther)}</p>}
      <h2>{t(T.engines)}</h2>
      <p>{t(T.enginesHelp)}</p>
      <div class="fields">
        <label class="field">
          <span>{t(T.photoEngine)}</span>
          <select value={app.engineChoice.value['image-codec']} onChange={(e) => app.setEngine('image-codec', e.currentTarget.value)}>
            {engines.list('image-codec').map(({ info }) => <option key={info.id} value={info.id}>{info.name}</option>)}
          </select>
        </label>
      </div>
      <h2>{t(T.about)}</h2>
      <p>{t(T.privacy)}</p>
      <p>{t(T.version)} {__VERSION__}. <a href="https://github.com/arcdipesh/badda">{t(T.source)}</a></p>
    </>
  );
}

function Missing() {
  return <><h1>{t(T.missing)}</h1><p><a href="#/">{t(T.home)}</a></p></>;
}
