import { signal, type Signal } from '@preact/signals';
import type { Listening, Localized } from '@badda/core';
import { SpeakIcon, StopIcon } from '@badda/ui';
import * as app from './state';
import { T } from './strings';

const t = (text: Localized) => text[app.lang.value];
const LANGUAGES = [['ne-NP', 'नेपाली'], ['en-IN', 'English']] as const;

/** Null when quiet, "ask" while the person reads where the sound goes. */
const state = signal<null | 'ask' | Listening>(null);
const language = signal(app.platform.settings.get('voice.language') ?? 'ne-NP');

/** The typed text and the spoken text share one box, so a wrong word can be corrected. */
async function listen(text: Signal<string>) {
  app.platform.settings.set('voice.read', 'yes');
  const now = app.platform.listen!({ language: language.value, onWords: (words) => (text.value = words) });
  state.value = now;
  app.say('voice-listening');
  const answer = await now.done;
  // Another tap may have started a new one in the meantime.
  if (state.value !== now) return;
  state.value = null;
  if ('text' in answer) {
    text.value = answer.text;
    return app.submit(answer.text);
  }
  app.say(answer.problem === 'cancelled' ? 'greeting' : `voice-${answer.problem}`);
}

export function stopListening() {
  const now = state.value;
  state.value = null;
  if (now && now !== 'ask') now.cancel();
}

export function SpeakButton({ text }: { text: Signal<string> }) {
  if (!app.platform.listen) return null;
  const now = state.value;
  const listening = now !== null && now !== 'ask';
  const press = () => {
    if (listening) return now.finish();
    if (now === 'ask') {
      app.say('greeting');
      return (state.value = null);
    }
    if (app.platform.settings.get('voice.read')) return void listen(text);
    state.value = 'ask';
    app.say('voice-ask');
  };
  return (
    <button type="button" class={`speak ${listening ? 'live' : ''}`} aria-label={t(listening ? T.stop : T.speak)} aria-expanded={now === 'ask'} onClick={press}>
      {listening ? <StopIcon size={20} /> : <SpeakIcon />}
    </button>
  );
}

/** Under the box: which language, and the first time, where the sound goes. */
export function SpeakPanel({ text }: { text: Signal<string> }) {
  const now = state.value;
  if (!now) return null;
  const choose = (code: string) => {
    language.value = code;
    app.platform.settings.set('voice.language', code);
    if (now === 'ask') return;
    stopListening();
    text.value = '';
    void listen(text);
  };
  return (
    <div class="speaking">
      <div class="pair" role="group" aria-label={t(T.speakIn)}>
        {LANGUAGES.map(([code, name]) => <button key={code} type="button" lang={code} aria-pressed={language.value === code} onClick={() => choose(code)}>{name}</button>)}
      </div>
      {now === 'ask' && (
        <>
          <p>{t(T.speakNote)}</p>
          <div class="actions"><button type="button" class="main" onClick={() => void listen(text)}><SpeakIcon />{t(T.speakStart)}</button></div>
        </>
      )}
    </div>
  );
}
