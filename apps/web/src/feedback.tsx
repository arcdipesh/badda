import { useSignal } from '@preact/signals';
import type { Localized } from '@badda/core';
import { OpenPageIcon, SendIcon } from '@badda/ui';
import { Badda, Line } from './badda';
import * as app from './state';
import { T } from './strings';

const t = (text: Localized) => text[app.lang.value];
const MOST = 160;

/** "Badda didn't get it": missed phrases and slang, which people look through to teach him. */
export function Feedback() {
  const said = useSignal(app.report.value.said.slice(0, MOST));
  const wanted = useSignal('');
  const note = useSignal('');
  const busy = useSignal(false);
  const { server } = app.platform;
  const { opened } = app.report.value;
  const empty = !said.value.trim() && !note.value.trim();
  const fields = { said: said.value, wanted: wanted.value, opened, note: note.value, lang: app.lang.value, version: __VERSION__ };

  async function send() {
    busy.value = true;
    const sent = await server!.send('/feedback', { method: 'POST', body: JSON.stringify(fields) }).then((r) => r.ok, () => false);
    busy.value = false;
    app.say(sent ? 'feedback-thanks' : 'feedback-failed');
    if (sent) [said.value, wanted.value, note.value, app.report.value] = ['', '', '', { said: '', opened: '' }];
  }
  /** Without a server the note goes to the project's public page, and only if the person sends it there. */
  const github = `https://github.com/arcdipesh/badda/issues/new?${new URLSearchParams({
    title: said.value.trim() ? `Badda missed: ${said.value.trim()}` : 'Feedback',
    body: Object.entries(fields).filter(([, value]) => value.trim()).map(([name, value]) => `**${name}:** ${value.trim()}`).join('\n'),
  })}`;

  return (
    <>
      <section class="says"><Badda /><Line /></section>
      <div class="fields">
        <label class="field wide"><span>{t(T.said)}</span><input type="text" maxLength={MOST} value={said.value} onInput={(e) => (said.value = e.currentTarget.value)} /></label>
        <label class="field wide">
          <span>{t(T.wanted)}</span>
          <select value={wanted.value} onChange={(e) => (wanted.value = e.currentTarget.value)}>
            <option value="">{t(T.wantedNone)}</option>
            {app.tools.map((tool) => <option key={tool.id} value={tool.id}>{t(tool.title)}</option>)}
            <option value="other">{t(T.wantedOther)}</option>
          </select>
        </label>
        <label class="field wide typing"><span>{t(T.note)}</span><textarea rows={3} maxLength={MOST} value={note.value} onInput={(e) => (note.value = e.currentTarget.value)} /></label>
      </div>
      <p class="quiet">{t(server ? T.sends : T.onGithub)}</p>
      <div class="actions">
        {server ? <button class="main" disabled={empty || busy.value} onClick={() => void send()}><SendIcon />{t(T.sendFeedback)}</button>
          : empty ? <button class="main" disabled><OpenPageIcon />{t(T.github)}</button>
          : <a class="button main" href={github} target="_blank" rel="noreferrer"><OpenPageIcon />{t(T.github)}</a>}
      </div>
    </>
  );
}
