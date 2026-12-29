import { computed, effect, signal } from '@preact/signals';
import {
  EngineHost, ToolRegistry, WITH_FILE, aboutFile, createCleaner, createRouter, createTalk, fileKind, lookAt, outside, plainlyOther, reply, suggest,
  type EngineSlot, type FileFacts, type FileKind, type Hearing, type QuickAction, type Lang, type Mood, type Register, type ReplyBank, type Slots, type ToolManifest,
} from '@badda/core';
import { adapters, engineConfig } from '@badda/engines';
import { createWebPlatform } from '@badda/platform';
import lexicon from '../../../data/lexicon.json';
import talk from '../../../data/talk.json';
import replies from '../../../data/replies.json';

export const platform = createWebPlatform({ server: __SERVER__, helper: __HELPER__ });
export const engines = new EngineHost(adapters, engineConfig, platform.device);

// Adding a folder under tools/ is all it takes: the shell is never edited.
const found = import.meta.glob<{ manifest: ToolManifest }>('../../../tools/*/manifest.ts', { eager: true });
export const registry = new ToolRegistry(
  Object.fromEntries(Object.entries(found).map(([path, module]) => [path.split('/').at(-2)!, module.manifest])),
);
export const tools = registry.available(platform.capabilities());
const clean = createCleaner(lexicon), chat = createTalk(talk);
const ask = createRouter(engines, clean, tools);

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
/** The files that the next request is about: attached, dropped, pasted, from another app, or just made by a tool. */
export const desk = signal<File[]>([]);
const MOST = 20;
/** What tools have made last. */
export const results = signal<File[]>([]);
/** Tools that can open all of these together. */
export function able(files: File[]): ToolManifest[] {
  const kinds = files.map(fileKind);
  return tools.filter((tool) => kinds.length && (kinds.length === 1 || tool.opensMany) && kinds.every((kind) => kind && tool.opens?.includes(kind)));
}
export interface Quick { tool: ToolManifest; action: QuickAction }
/** What Badda has seen of the files in the box. Null while he looks. */
const facts = signal<FileFacts | null>(null);
/** The tool that made what is in the box. */
let maker: string | undefined;
let looking = 0;
effect(() => {
  const files = desk.value, mine = ++looking, after = files.length && files.every((f) => results.peek().includes(f)) ? maker : undefined;
  facts.value = null;
  if (!files.length) return;
  const seen = (now: FileFacts | null) => { if (mine === looking && !facts.peek()) facts.value = now; };
  void lookAt(files, after).then(seen);
  // A huge photo takes a while. The suggestions come without it, and do not move once they are there.
  setTimeout(() => seen(outside(files, after)), 1500);
});
/** The next steps that suit the files in the box, best first. */
export const next = computed<Quick[]>(() => (facts.value ? suggest(able(desk.value), facts.value, desk.value.map(fileKind) as FileKind[]) : []));
/** Puts files in the box. On a tool that can open them they start right away. */
export function attach(files: File[]) {
  const known = files.filter(fileKind).slice(0, MOST);
  if (!known.length) return files.length ? say('files-unknown') : undefined;
  const here = toolOf(path.value);
  // More of the same kind joins what is there: three photos, dropped one by one, become one PDF.
  desk.value = path.value.startsWith('/t/') ? known : [...desk.value, ...known].slice(-MOST);
  if (here && able(known).includes(here)) return openTool(here, slots.value, known);
  say('files-opened');
}
function toolOf(at: string) { return at.startsWith('/t/') ? registry.get(at.slice(3).split('/')[0]!) : undefined; }
/** The files the tool on show was opened with. */
export const opened = signal<File[] | undefined>(undefined);
platform.onOpened((files) => {
  desk.value = files;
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

export type Theme = 'auto' | 'light' | 'dark';
const savedTheme = platform.settings.get('theme');
/** `auto` follows the device. */
export const theme = signal<Theme>(savedTheme === 'light' || savedTheme === 'dark' ? savedTheme : 'auto');
const night = signal(platform.dark.now());
platform.dark.onChange(() => (night.value = platform.dark.now()));
export const isDark = computed(() => (theme.value === 'auto' ? night.value : theme.value === 'dark'));
effect(() => {
  const root = document.documentElement;
  if (theme.value === 'auto') delete root.dataset.theme;
  else root.dataset.theme = theme.value;
  platform.settings.set('theme', theme.value);
  // The bar around the page on phones.
  for (const tag of document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')) tag.content = isDark.value ? '#1d2026' : '#f3f4f6';
});

/** The page the last request opened. While it is on show, its values must stay. */
let requested: string | null = null;
addEventListener('hashchange', () => {
  if (location.hash !== requested) turn++;
  path.value = location.hash.slice(1) || '/';
  // Compare addresses, not event order: two quick changes can arrive as events late, both showing the last page.
  if (location.hash === requested) return;
  requested = null;
  // A tool opened by its button gets the files in the box. Going home puts them away.
  const tool = toolOf(path.value);
  if (path.value === '/') desk.value = [];
  opened.value = tool && able(desk.value).includes(tool) ? desk.value : undefined;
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

/** A tool that people work in for a while hears the next sentence first. */
let hearing: Hearing | null = null;
export const hear = (listener: Hearing | null) => void (hearing = listener);

let turn = 0;
export async function submit(raw: string) {
  if (!raw.trim()) return;
  const mine = ++turn;
  if (hearing && await hearing(raw)) {
    if (mine !== turn) return;
    asked.value = raw.trim();
    return;
  }
  if (mine !== turn) return;
  const words = chat(raw);
  if (words) {
    // He is being talked to, not asked for something.
    register.value = clean(raw).register;
    asked.value = raw.trim();
    choices.value = words === 'talk-can' ? tools : [];
    slots.value = {};
    say(words);
    return go('#/which');
  }
  const files = desk.value, fit = able(files);
  // With files in the box, the tools that can open them get the first chance.
  // "Make this smaller" says nothing about what "this" is. The file in the box does.
  const first = fit.length && !plainlyOther(clean(raw), tools, fit) ? await createRouter(engines, clean, fit, WITH_FILE)(aboutFile(raw, fileKind(files[0]!)!)) : null;
  const route = first?.kind === 'open' ? first : await ask(raw);
  if (mine !== turn) return;
  register.value = route.query.register;
  asked.value = raw.trim();
  if (route.kind === 'open') {
    remember(raw.trim());
    return openTool(route.tool, route.tool.readSlots?.(route.query), fit.includes(route.tool) ? files : undefined);
  }
  if (helperOn.value) {
    say('helper-asking');
    const tool = await secondLook(raw);
    // Something else was asked, or another page opened, while waiting.
    if (mine !== turn) return;
    if (tool) {
      remember(raw.trim());
      openTool(tool, tool.readSlots?.(route.query), fit.includes(tool) ? files : undefined);
      return say('helper-picked');
    }
  }
  choices.value = fit.length ? fit : route.kind === 'choose' ? route.tools : tools;
  slots.value = {};
  say(fit.length ? 'choose' : route.kind);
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
  openTool(tool, pending ? tool.readSlots?.(pending) : {}, able(desk.value).includes(tool) ? desk.value : undefined);
  pending = null;
}
/** A ready-made request: straight to its tool, with the files in the box. */
export function runQuick({ tool, action }: Quick) {
  const query = clean(action.say);
  turn++;
  register.value = 'friendly';
  asked.value = action.label[lang.value];
  openTool(tool, tool.readSlots?.(query), desk.value.length ? desk.value : undefined);
}
/** A tool made something. The next request is about that, unless other files are put in the box. */
export function made(files: File[]) {
  maker = toolOf(path.value)?.id;
  results.value = files.filter(fileKind);
  desk.value = results.value;
}

export async function setEngine(slot: EngineSlot, id: string) {
  await engines.release([slot]);
  engines.use(slot, id);
  engineChoice.value = { ...engineChoice.value, [slot]: id };
  platform.settings.set(`engine.${slot}`, id);
}
