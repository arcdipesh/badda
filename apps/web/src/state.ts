import { computed, effect, signal } from '@preact/signals';
import {
  EngineHost, ToolRegistry, createCleaner, createRouter, reply,
  type EngineSlot, type Lang, type Mood, type Register, type ReplyBank, type Slots, type ToolManifest,
} from '@badda/core';
import { adapters, engineConfig } from '@badda/engines';
import { createWebPlatform } from '@badda/platform';
import lexicon from '../../../data/lexicon.json';
import replies from '../../../data/replies.json';

export const platform = createWebPlatform({ server: __SERVER__, helper: __HELPER__ });
export const engines = new EngineHost(adapters, engineConfig, platform.device);

// Adding a folder under tools/ is all it takes: the shell is never edited.
const found = import.meta.glob<{ manifest: ToolManifest }>('../../../tools/*/manifest.ts', { eager: true });
export const registry = new ToolRegistry(
  Object.fromEntries(Object.entries(found).map(([path, module]) => [path.split('/').at(-2)!, module.manifest])),
);
export const tools = registry.available(platform.capabilities());
const ask = createRouter(engines, createCleaner(lexicon), tools);

/* ---- the one state store ---- */

const savedLang = platform.settings.get('lang') ?? platform.device.language.slice(0, 2);
export const lang = signal<Lang>(savedLang === 'ne' ? 'ne' : 'en');
export const register = signal<Register>('friendly');
/** The page on show, from the part of the address after #. */
export const path = signal(location.hash.slice(1) || '/');
/** What Badda says when a page opens by its address and not by a request. */
const opening = (at: string) => (at.startsWith('/t/') ? 'open' : at === '/feedback' ? 'feedback-ask' : at === '/open' ? 'files-none' : at.startsWith('/sync') ? 'sync-ask' : 'greeting');
export const line = signal<{ key: string; values?: Record<string, string> }>({ key: opening(path.value) });
export const spoken = computed(() => reply(replies, line.value.key, register.value, lang.value, line.value.values));
export const mood = computed(() => (replies as ReplyBank)[line.value.key]!.mood as Mood);
/** The request on show, in the person's own words. Null when they opened a tool by its button. */
export const asked = signal<string | null>(null);
export const choices = signal<ToolManifest[] | null>(null);
export const slots = signal<Slots>({});
/** Changes with every request, so asking again reopens the tool with new values. */
export const request = signal(0);
/** Files from another app, waiting for the person to say what to do with them. */
export const waiting = signal<File[]>([]);
/** The files the tool on show was opened with. */
export const opened = signal<File[] | undefined>(undefined);
platform.onOpened((files) => {
  waiting.value = files;
  go('#/open');
  path.value = '/open';
  say('files-opened');
});
export const engineChoice = signal<Partial<Record<EngineSlot, string>>>({});

for (const slot of engines.slots()) {
  const saved = platform.settings.get(`engine.${slot}`);
  if (saved && engines.list(slot).some((a) => a.info.id === saved)) engines.use(slot, saved);
  engineChoice.value = { ...engineChoice.value, [slot]: engines.current(slot) };
}

const saved = platform.settings.get('recent');
/** The last few requests, kept only on this device. */
export const recent = signal<string[]>(saved ? saved.split('\n').filter(Boolean) : []);
const remember = (raw: string) => setRecent([raw, ...recent.value.filter((r) => r !== raw)].slice(0, 20));
export function setRecent(list: string[]) {
  recent.value = list;
  platform.settings.set('recent', list.join('\n'));
}

effect(() => {
  document.documentElement.lang = lang.value;
  platform.settings.set('lang', lang.value);
});

/** The page the last request opened. While it is on show, its values must stay. */
let requested: string | null = null;
addEventListener('hashchange', () => {
  if (location.hash !== requested) turn++;
  path.value = location.hash.slice(1) || '/';
  // Compare addresses, not event order: two quick changes can arrive as events late, both showing the last page.
  if (location.hash === requested) return;
  requested = null;
  opened.value = undefined;
  slots.value = {};
  choices.value = null;
  asked.value = null;
  register.value = 'friendly';
  say(opening(path.value));
  scrollTo(0, 0);
});

export function say(key: string, values?: Record<string, string>) {
  // An engine that cannot load without internet is not broken, only out of reach.
  const offline = key === 'engine-failed' && !platform.capabilities().has('online');
  line.value = offline ? { key: 'offline' } : { key, values };
}

export function openTool(tool: ToolManifest, withSlots: Slots = {}, files?: File[]) {
  opened.value = files;
  waiting.value = [];
  slots.value = withSlots;
  choices.value = null;
  request.value++;
  say('open');
  go(`#/t/${tool.id}`);
}

/** Moves to a page without the reset that a plain link gives. */
function go(hash: string) {
  requested = hash;
  if (location.hash === hash) return;
  location.hash = hash;
  scrollTo(0, 0);
}

/** Off until the person switches it on in Settings. */
export const helperOn = signal(!!platform.server?.helper && platform.settings.get('helper') === 'yes');
export function setHelper(on: boolean) {
  helperOn.value = on;
  platform.settings.set('helper', on ? 'yes' : 'no');
}
/** Asks a language model which tool a request means. Null when it does not know, takes too long or cannot be reached. */
async function secondLook(raw: string): Promise<ToolManifest | null> {
  try {
    const answer = await platform.server!.send('/understand', { method: 'POST', body: JSON.stringify({ said: [...raw.trim()].slice(0, 200).join('') }), signal: AbortSignal.timeout(8000) });
    const { tool } = answer.ok ? (await answer.json()) as { tool: string | null } : { tool: null };
    return tools.find((t) => t.id === tool) ?? null;
  } catch {
    return null;
  }
}

let turn = 0;
export async function submit(raw: string) {
  if (!raw.trim()) return;
  const mine = ++turn, route = await ask(raw);
  register.value = route.query.register;
  asked.value = raw.trim();
  if (route.kind === 'open') {
    remember(raw.trim());
    return openTool(route.tool, route.tool.readSlots?.(route.query));
  }
  if (helperOn.value) {
    say('helper-asking');
    const tool = await secondLook(raw);
    // Something else was asked, or another page opened, while waiting.
    if (mine !== turn) return;
    if (tool) {
      remember(raw.trim());
      openTool(tool, tool.readSlots?.(route.query));
      return say('helper-picked');
    }
  }
  choices.value = route.kind === 'choose' ? route.tools : tools;
  slots.value = {};
  say(route.kind);
  go('#/which');
  pending = route.query;
}

/** What went wrong, for the feedback page: the words, and the tool they opened. */
export const report = signal<{ said: string; opened: string }>({ said: '', opened: '' });
export function openFeedback(opened = '') {
  report.value = { said: asked.value ?? '', opened };
  location.hash = '#/feedback';
}

let pending: Parameters<NonNullable<ToolManifest['readSlots']>>[0] | null = null;

/** The person picked one of the buttons Badda offered. */
export function pickChoice(tool: ToolManifest) {
  openTool(tool, pending ? tool.readSlots?.(pending) : {});
  pending = null;
}

export async function setEngine(slot: EngineSlot, id: string) {
  await engines.release([slot]);
  engines.use(slot, id);
  engineChoice.value = { ...engineChoice.value, [slot]: id };
  platform.settings.set(`engine.${slot}`, id);
}
