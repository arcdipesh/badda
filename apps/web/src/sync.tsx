import { useSignal } from '@preact/signals';
import { readCode, showCode, type Localized } from '@badda/core';
import { CopyIcon, DeleteIcon, DoneIcon, LockIcon, ShareIcon, SyncIcon, WarningIcon } from '@badda/ui';
import { Badda, Line } from './badda';
import * as keep from './keep';
import * as app from './state';
import { T } from './strings';

const t = (text: Localized) => text[app.lang.value];

/** `code` comes from a link that another device made. */
export function SyncPage({ code }: { code: string }) {
  const typed = useSignal(code ? showCode(readCode(code) ?? code) : '');
  const copied = useSignal(false);
  const now = keep.kept.value, busy = keep.busy.value, { platform } = app;
  const tell = (how: keep.Outcome, good: string) => app.say(how === 'done' ? good : how === 'offline' ? 'offline' : `sync-${how}`);
  const link = now && `${platform.server?.origin}/#/sync/${now.code}`;

  if (!platform.server) return <p>{t(T.syncMissing)}</p>;
  return (
    <>
      <section class="says"><Badda /><Line /></section>
      {now && (!code || readCode(code) === now.code) ? (
        <>
          <p>{t(T.syncIsOn)}{now.at > 0 && ` ${t(T.syncAt)} ${new Date(now.at).toLocaleString(app.lang.value === 'ne' ? 'ne-NP' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short' })}.`}</p>
          <div class="actions"><button type="button" class="main" disabled={busy} onClick={() => void keep.syncNow().then((how) => tell(how, 'sync-done'))}><SyncIcon />{t(T.syncNow)}</button></div>
          <h2>{t(T.syncAdd)}</h2>
          <p>{t(T.syncAddHow)}</p>
          <p class="found code">{showCode(now.code)}</p>
          <div class="actions">
            <button type="button" onClick={() => void platform.copy(link!).then(() => (copied.value = true), () => app.say('copy-failed'))}>{copied.value ? <DoneIcon /> : <CopyIcon />}{t(copied.value ? T.copied : T.syncCopy)}</button>
            {platform.shareText && <button type="button" onClick={() => void platform.shareText!(link!).catch(() => {})}><ShareIcon />{t(T.syncSend)}</button>}
          </div>
          <p class="problem"><WarningIcon size={20} /> {t(T.syncSecret)}</p>
          <h2>{t(T.syncStop)}</h2>
          <p>{t(T.syncStopHow)}</p>
          <div class="actions">
            <button type="button" disabled={busy} onClick={() => { keep.leave(); app.say('sync-off'); }}>{t(T.syncLeave)}</button>
            <button type="button" class="danger" disabled={busy} onClick={() => void keep.end().then((how) => tell(how, 'sync-over'))}><DeleteIcon />{t(T.syncEnd)}</button>
          </div>
        </>
      ) : (
        <>
          <p>{t(T.syncWhat)}</p>
          <p><LockIcon size={18} /> {t(T.syncHow)}</p>
          {!code && <div class="actions"><button type="button" class="main" disabled={busy} onClick={() => void keep.start().then((how) => tell(how, 'sync-on'))}><SyncIcon />{t(T.syncStart)}</button></div>}
          <h2>{t(T.syncHave)}</h2>
          <form onSubmit={(e) => {
            e.preventDefault();
            const real = readCode(typed.value);
            if (!real) return app.say('sync-none');
            void keep.join(real).then((how) => {
              tell(how, 'sync-done');
              // The code should not stay in the address, where the next person can read it.
              if (how === 'done' && code) location.replace('#/sync');
            });
          }}>
            <label class="field wide"><span>{t(T.syncCode)}</span><input type="text" autocomplete="off" autocapitalize="characters" spellcheck={false} value={typed.value} onInput={(e) => (typed.value = e.currentTarget.value)} /></label>
            <p class="quiet">{t(T.syncOwn)}</p>
            <div class="actions"><button class={code ? 'main' : ''} disabled={busy || !typed.value.trim()}>{t(T.syncJoin)}</button></div>
          </form>
        </>
      )}
      {busy && <progress />}
    </>
  );
}
