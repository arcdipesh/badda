import { signal, useSignal } from '@preact/signals';
import { useEffect } from 'preact/hooks';
import type { ComponentChildren, ComponentType } from 'preact';
import { type Localized, type Tool, type ToolManifest } from '@badda/core';
import { BackIcon, DarkIcon, DeleteIcon, FeedbackIcon, HistoryIcon, HomeIcon, InstallIcon, LightIcon, SettingsIcon, SyncIcon } from '@badda/ui';
import { registerSW } from 'virtual:pwa-register';
import { Badda, Line, Wordmark } from './badda';
import { Box, DropZone } from './box';
import { Feedback } from './feedback';
import { InstallHelp } from './install';
import * as keep from './keep';
import { SyncPage } from './sync';
import * as app from './state';
import { T } from './strings';

const t = (text: Localized) => text[app.lang.value];

const updateReady = signal(false);
const applyUpdate = registerSW({ onNeedRefresh: () => (updateReady.value = true) });

const TABS: [path: string, label: Localized, icon: ComponentType<{ size?: number }>][] = [
  ['/', T.home, HomeIcon], ['/history', T.history, HistoryIcon], ['/settings', T.settings, SettingsIcon],
];

export function App() {
  const path = app.path.value;
  const tool = path.startsWith('/t/') ? app.registry.get(path.slice(3).split('/')[0]!) : undefined;
  /** "#/t/share/abc" gives the tool "abc", for links that people send each other. */
  const link = path.startsWith('/t/') ? path.split('/').slice(3).join('/') : '';
  return (
    <div class="shell">
      <main>
        {updateReady.value && (
          <p class="update" role="status">{t(T.update)} <button onClick={() => applyUpdate(true)}><SyncIcon />{t(T.reload)}</button></p>
        )}
        {path === '/which' && app.choices.value ? <Which choices={app.choices.value} />
          : path === '/' || path === '/which' || path === '/open' ? <Home />
          : path === '/history' ? <History />
          : path === '/settings' ? <Settings />
          : path === '/sync' || path.startsWith('/sync/') ? <><Title back>{t(T.sync)}</Title><SyncPage key={path} code={path.slice(6)} /></>
          : path === '/feedback' ? <><Title back>{t(T.feedback)}</Title><Feedback /></>
          : tool ? <ToolPage key={tool.id + link} tool={tool} link={link} />
          : <><h1>{t(T.missing)}</h1><p><a href="#/">{t(T.home)}</a></p></>}
        {(path === '/which' && app.choices.value) || (tool && tool.kind !== 'games') ? <Box docked /> : null}
      </main>
      <DropZone />
      <nav class="tabs" aria-label={t(T.main)}>
        <a class="brand" href="#/" tabIndex={-1} aria-hidden="true"><Wordmark /></a>
        {TABS.map(([to, label, Icon]) => (
          <a key={to} href={`#${to}`} aria-current={path === to ? 'page' : undefined}><span><Icon size={24} /></span>{t(label)}</a>
        ))}
      </nav>
    </div>
  );
}

const Asked = () => (app.asked.value ? <p class="asked">{app.asked.value}</p> : null);

/** Something a tool shows every day, such as today's date. Its place is kept while it loads, so nothing jumps. */
function StripOf({ tool }: { tool: ToolManifest }) {
  const loaded = useSignal<Awaited<ReturnType<NonNullable<ToolManifest['strip']>>> | null>(null);
  useEffect(() => { tool.strip!().then((m) => (loaded.value = m), () => {}); }, []);
  const Strip = loaded.value?.Strip;
  return <a class="strip" href={`#/t/${tool.id}`} aria-label={t(tool.title)}>{Strip && <Strip lang={app.lang.value} />}</a>;
}

/** Language and light or dark, one press each. The language button is written in the language it leads to. */
function Switches() {
  const nepali = app.lang.value === 'ne', dark = app.isDark.value;
  return (
    <>
      <button type="button" class="switch word" lang={nepali ? 'en' : 'ne'} aria-label={nepali ? 'English' : 'नेपाली'} title={nepali ? 'English' : 'नेपाली'} onClick={() => (app.lang.value = nepali ? 'en' : 'ne')} data-short={nepali ? 'EN' : 'ने'}><span>{nepali ? 'English' : 'नेपाली'}</span></button>
      <button type="button" class="switch" aria-label={t(dark ? T.toLight : T.toDark)} title={t(dark ? T.toLight : T.toDark)} onClick={() => (app.theme.value = dark ? 'light' : 'dark')}>{dark ? <LightIcon size={22} /> : <DarkIcon size={22} />}</button>
    </>
  );
}

function Home() {
  return (
    <div class="home">
      <div class="top">
        {app.tools.filter((tool) => tool.strip).map((tool) => <StripOf key={tool.id} tool={tool} />)}
        <Switches />
      </div>
      <header class="hello">
        <Badda />
        <h1><Line /></h1>
        <Box />
      </header>
      {/* The box is the way in. This is for looking around. */}
      <details class="all">
        <summary>{t(T.allTools)}</summary>
        <ul class="tools">
          {app.tools.map(({ id, kind, label, title, icon: Icon }) => (
            <li key={id}><a href={`#/t/${id}`} title={t(title)}><span class={`badge ${kind}-kind`}><Icon size={30} /></span>{t(label)}</a></li>
          ))}
        </ul>
      </details>
    </div>
  );
}

function Which({ choices }: { choices: ToolManifest[] }) {
  return (
    <>
      <Asked />
      <section class="which">
        <Badda />
        <h1><Line /></h1>
      </section>
      <ul class="picks">
        {choices.map((c) => <li key={c.id}><button onClick={() => app.pickChoice(c)}><span class={`badge ${c.kind}-kind`}><c.icon size={28} /></span>{t(c.title)}</button></li>)}
      </ul>
      {choices.length > 0 && <p class="quiet missed"><button type="button" onClick={() => app.openFeedback()}><FeedbackIcon size={20} />{t(T.notUnderstood)}</button></p>}
    </>
  );
}

function ToolPage({ tool, link }: { tool: ToolManifest; link: string }) {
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
      <Title back>{t(tool.title)}</Title>
      <Asked />
      <section class="says"><Badda /><Line /></section>
      {failed.value && <p class="problem" role="alert">{t(T.failed)} <button onClick={load}><SyncIcon />{t(T.retry)}</button></p>}
      {View && (
        <View
          key={app.request.value} slots={link ? { link } : app.slots.value} lang={app.lang.value} say={app.say}
          opened={app.opened.value} made={app.made} hear={app.hear} ask={(raw) => void app.submit(raw)} ctx={{ engines: app.engines, platform: app.platform }}
        />
      )}
      {View && app.asked.value && <p class="quiet missed"><button type="button" onClick={() => app.openFeedback(tool.id)}><FeedbackIcon size={20} />{t(T.notThis)}</button></p>}
    </>
  );
}

const Title = ({ back, children }: { back?: boolean; children: ComponentChildren }) => (
  <div class="title">
    {back && <a class="icon" href="#/" aria-label={t(T.back)}><BackIcon /></a>}
    <h1>{children}</h1>
  </div>
);

function History() {
  return (
    <>
      <Title>{t(T.history)}</Title>
      {!app.recent.value.length ? <p>{t(T.noHistory)}</p> : (
        <>
          <ul class="picks">
            {app.recent.value.map((r) => <li key={r}><button onClick={() => app.submit(r)}><HistoryIcon size={24} />{r}</button></li>)}
          </ul>
          <div class="actions"><button class="danger" onClick={() => app.setRecent([])}><DeleteIcon />{t(T.clear)}</button></div>
        </>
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
      <Title>{t(T.settings)}</Title>
      <div class="fields">
        <label class="field">
          <span>{t(T.language)}</span>
          <select value={app.lang.value} onChange={(e) => (app.lang.value = e.currentTarget.value === 'ne' ? 'ne' : 'en')}>
            <option value="en">English</option>
            <option value="ne">नेपाली</option>
          </select>
        </label>
        <label class="field">
          <span>{t(T.theme)}</span>
          <select value={app.theme.value} onChange={(e) => (app.theme.value = e.currentTarget.value as app.Theme)}>
            <option value="auto">{t(T.themeAuto)}</option>
            <option value="light">{t(T.themeLight)}</option>
            <option value="dark">{t(T.themeDark)}</option>
          </select>
        </label>
      </div>
      {platform.server && (
        <>
          <h2>{t(T.sync)}</h2>
          <p>{t(T.syncWhat)}</p>
          <div class="actions"><a class="button" href="#/sync"><SyncIcon />{t(T.sync)}: {t(keep.kept.value ? T.syncOnShort : T.syncOff)}</a></div>
        </>
      )}
      <h2>{t(T.install)}</h2>
      {platform.device.standalone ? <p>{t(T.installed)}</p>
        : canInstall.value ? <div class="actions"><button class="main" onClick={() => canInstall.value?.()}><InstallIcon />{t(T.install)}</button></div>
        : <InstallHelp />}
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
      {platform.server?.helper && (
        <>
          <label class="inline"><input type="checkbox" checked={app.helperOn.value} onChange={(e) => app.setHelper(e.currentTarget.checked)} />{t(T.helper)}</label>
          <p class="quiet">{t(T.helperHow)}</p>
        </>
      )}
      <h2>{t(T.about)}</h2>
      <Wordmark />
      <p>{t(T.privacy)}{app.platform.server && ` ${t(T.privacyShare)}`} <a href="./privacy.html">{t(T.privacyMore)}</a></p>
      <div class="actions"><button onClick={() => app.openFeedback()}><FeedbackIcon />{t(T.feedback)}</button></div>
      <p>{t(T.version)} {__VERSION__}. <a href="https://github.com/arcdipesh/badda">{t(T.source)}</a></p>
    </>
  );
}
