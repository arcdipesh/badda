import type { ListenOptions, ListenProblem, Listening } from '@badda/core';

/** The parts of the Web Speech API that Badda uses. TypeScript does not ship these types. */
interface Recogniser extends EventTarget {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  processLocally?: boolean;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
}
interface RecogniserClass {
  new (): Recogniser;
  available?: (options: { langs: string[]; processLocally: boolean }) => Promise<string>;
}

const PROBLEMS: Record<string, ListenProblem> = {
  'not-allowed': 'blocked', 'service-not-allowed': 'blocked', 'audio-capture': 'blocked', 'language-not-supported': 'blocked',
  'no-speech': 'silent', aborted: 'cancelled',
};

export function createListen(): ((options: ListenOptions) => Listening) | undefined {
  const scope = globalThis as { SpeechRecognition?: RecogniserClass; webkitSpeechRecognition?: RecogniserClass };
  const Speech = scope.SpeechRecognition ?? scope.webkitSpeechRecognition;
  if (!Speech) return undefined;

  return ({ language, onWords }) => {
    const ear = new Speech();
    let heard = '', problem: ListenProblem | undefined, ended = false;
    let settle!: (answer: { text: string } | { problem: ListenProblem }) => void;
    const done = new Promise<{ text: string } | { problem: ListenProblem }>((resolve) => (settle = resolve));
    const end = () => {
      ended = true;
      settle(heard && !problem ? { text: heard } : { problem: problem ?? 'silent' });
    };
    ear.lang = language;
    ear.interimResults = true;
    ear.continuous = false;
    ear.onresult = ({ results }) => {
      heard = Array.from(results, (r) => r[0]!.transcript).join('').trim();
      onWords(heard);
    };
    ear.onerror = ({ error }) => (problem = PROBLEMS[error] ?? (navigator.onLine ? 'failed' : 'offline'));
    ear.onend = end;
    const start = () => {
      if (ended) return;
      try {
        ear.start();
      } catch {
        problem = 'failed';
        end();
      }
    };
    // Where the phone can do it by itself, the sound stays on it. Safari needs start() inside the tap, so nothing may wait there.
    if (Speech.available) {
      Speech.available({ langs: [language], processLocally: true }).then((state) => (ear.processLocally = state === 'available'), () => {}).then(start);
    } else start();

    return {
      done,
      finish: () => ear.stop(),
      cancel() {
        problem = 'cancelled';
        ear.abort();
        end();
      },
    };
  };
}
