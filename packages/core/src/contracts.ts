/**
 * The four contracts. Everything in Badda plugs into one of these.
 * Changing this file needs a decision record in docs/decisions/.
 */
import type { ComponentType } from 'preact';

export type Lang = 'en' | 'ne';
export type Register = 'casual' | 'friendly' | 'formal';
export type Localized = Record<Lang, string>;

/* ---------- 1. Tool ---------- */

export interface CleanQuery {
  /** What the person typed. */
  raw: string;
  /** Lower-cased words with slang mapped to canonical words and fillers dropped. */
  tokens: string[];
  register: Register;
}

export type Slots = Record<string, string | number | undefined>;

export type Capability = 'camera' | 'share' | 'online' | 'server';

/** What a tool can start from when another app hands Badda a file. */
export type FileKind = 'photo' | 'pdf' | 'table' | 'text' | 'office';

/** What Badda can tell about the files in the box. Anything it could not see is left out. */
export interface FileFacts {
  kind: FileKind;
  count: number;
  /** Of the biggest one. */
  bytes: number;
  name: string;
  /** "jpg", without the dot. */
  end: string;
  width?: number;
  height?: number;
  /** A photo of something written, such as a letter. */
  written?: boolean;
  /** See-through, as after removing the background. */
  clear?: boolean;
  /** How a table or a text starts. */
  text?: string;
  /** The tool that has just made it. */
  after?: string;
}

/** A request that is already written. Pressing it does what typing it would do. */
export interface QuickAction {
  label: Localized;
  say: string;
  /** Only for these kinds of file. Everything the tool opens when left out. */
  kinds?: FileKind[];
  /** True needs several files, false exactly one. */
  many?: boolean;
  /** Also shown on the home page before there is a file. */
  home?: boolean;
  /** How well it suits these files as the next step, 0 to 1. The best come first, and below 0.2 it is not offered. 0.5 when left out. */
  when?: (about: FileFacts) => number;
}

export interface ToolManifest {
  /** Must match the folder name. */
  id: string;
  phase: 1 | 2 | 3;
  title: Localized;
  /** One or two words for the button on the home screen. */
  label: Localized;
  /** From @badda/ui. */
  icon: ComponentType<{ size?: number }>;
  /** Sets the pastel behind its icon: papers and photos, numbers, or games. */
  kind: 'files' | 'numbers' | 'games';
  /** Place on the home screen, lowest first. */
  order: number;
  summary: Localized;
  /** Files it can start with, when they come from another app. */
  opens?: FileKind[];
  /** It can take several of them at once. */
  opensMany?: boolean;
  /** Things to do with a file, one press each. Badda offers them as soon as a file is in the box. */
  quick?: QuickAction[];
  /** Phrases people type. They train the router AND test it. The first is shown as a hint. */
  examples: string[];
  engines: EngineSlot[];
  /** The tool is hidden on devices without these. */
  needs?: Capability[];
  /**
   * How sure the tool is that a phrase is its own, 0 to 1, from its shape and not its words:
   * "25 * 4" or "2081-05-12". Checked before the intent engine.
   * Below 0 means surely not its own, however much the words look like it: "make a QR code" is not for the tool that reads them.
   */
  claims?: (query: CleanQuery) => number;
  /** Pull values such as sizes and units out of the query. */
  readSlots?: (query: CleanQuery) => Slots;
  /** Lazy, so a tool nobody opens costs nothing. */
  load: () => Promise<Tool>;
  /** A line or two for the home screen, which opens the tool when pressed. For things worth a glance every day, not for news. */
  strip?: () => Promise<{ Strip: ComponentType<{ lang: Lang }> }>;
}

export interface Tool {
  View: ComponentType<ToolViewProps>;
}

export interface ToolContext {
  engines: EngineRunner;
  platform: Platform;
}

export interface ToolViewProps {
  slots: Slots;
  /** Files from the box or from another app. Start with them as if the person had just chosen them. */
  opened?: File[];
  ctx: ToolContext;
  lang: Lang;
  /** Hands back what the tool made, so that the next request ("now make it a PDF") is about that. */
  made?: (files: File[]) => void;
  /**
   * For tools people work in for a while, such as the board: the next sentences come here first.
   * Answer false when a sentence is not about this tool, and Badda handles it as usual.
   */
  hear?: (listener: Hearing | null) => void;
  /** Says a ready sentence for the person, as if it was typed. For a next step that another tool does. Only after a press. */
  ask?: (raw: string) => void;
  /** Ask Badda to say a line from data/replies.json. */
  say: (key: string, values?: Record<string, string>) => void;
}

export type Hearing = (raw: string) => boolean | Promise<boolean>;

/* ---------- 2. Engine ---------- */

/** One entry per slot: what goes in and what comes out. */
export interface EngineIO {
  intent: { in: IntentInput; out: IntentMatch[] };
  'image-codec': { in: ImageEncodeInput; out: Blob };
  arithmetic: { in: { expression: string }; out: ArithmeticAnswer };
  algebra: { in: AlgebraTask; out: AlgebraAnswer };
  matrix: { in: MatrixTask; out: MatrixAnswer };
  stats: { in: StatsTask; out: StatsAnswer };
  papers: { in: PaperQuery; out: PaperResults };
  'legacy-font': { in: { text: string; to: 'unicode' | 'preeti' }; out: string };
  translit: { in: { text: string }; out: TypedPart[] };
  ocr: { in: OcrInput; out: { text: string; /** 0 to 100 */ confidence: number } };
  cutout: { in: { image: ImageData }; out: CutoutMask };
  heic: { in: { file: Blob }; out: ImageData };
  'scan-edges': { in: { image: ImageData }; out: { corners: Corner[]; /** 0 to 1 */ confidence: number } | null };
  qr: { in: { image: ImageData }; out: string | null };
  'pdf-edit': { in: PdfEdit; out: Uint8Array };
  'pdf-render': { in: PdfRenderInput; out: PdfPage };
  'game-ai': { in: GameInput; out: unknown };
  'card-ai': { in: CardInput; out: unknown };
}
export type EngineSlot = keyof EngineIO;

export interface IntentInput {
  tokens: string[];
  tools: { id: string; examples: string[][] }[];
}
export interface IntentMatch {
  toolId: string;
  /** 0 to 1. */
  score: number;
}
export interface ImageEncodeInput {
  image: ImageData;
  format: ImageFormat;
  /** 1 to 100. PNG ignores it. */
  quality: number;
}
export type ImageFormat = 'image/jpeg' | 'image/png' | 'image/webp';

/** A spot in a photo: 0 is the left or top edge, 1 the right or bottom. */
export interface Corner {
  x: number;
  y: number;
}

/** How likely each point belongs to the subject, 0 to 1. Usually smaller than the photo and stretched over it. */
export interface CutoutMask {
  mask: Float32Array;
  width: number;
  height: number;
}

/** A formula as a tree, so any engine can make one and any screen can draw it. */
export type MathNode =
  | { k: 'num'; n: bigint; d: bigint }
  /** Variables, and the constants e, pi, i and inf. */
  | { k: 'sym'; name: string }
  | { k: 'sum'; of: MathNode[] }
  | { k: 'prod'; of: MathNode[] }
  | { k: 'pow'; base: MathNode; exp: MathNode }
  | { k: 'fn'; name: string; arg: MathNode }
  /* For showing work, never for calculating. */
  | { k: 'eq'; left: MathNode; right: MathNode }
  | { k: 'diff'; of: MathNode; by: string }
  | { k: 'int'; of: MathNode; by: string; from?: MathNode; to?: MathNode }
  | { k: 'lim'; of: MathNode; by: string; to: MathNode }
  | { k: 'between'; of: MathNode; from: MathNode; to: MathNode };

export type AlgebraOp = 'solve' | 'simplify' | 'expand' | 'factor' | 'derive' | 'integrate' | 'limit';
export interface AlgebraTask {
  op: AlgebraOp;
  /** As typed: "x^2 sin x", or "x + y = 5, x - y = 1". */
  text: string;
  /** Limits of an integral, as typed. */
  from?: string;
  to?: string;
  /** Where the variable goes in a limit, as typed. */
  at?: string;
}
export interface MathStep {
  /** Names a line of text in the tool, such as "product-rule". */
  rule: string;
  math: MathNode;
}
export type AlgebraAnswer =
  | {
    ok: true;
    /** What the engine understood. */
    problem: MathNode;
    steps: MathStep[];
    answer: MathNode[];
    /** Decimals beside answers that are not whole. */
    approx: (string | null)[];
    /** Set when there is something to say about the answer. */
    note?: 'none' | 'all' | 'no-real' | 'numeric' | 'plus-c' | 'no-limit';
  }
  | { ok: false; reason: 'syntax' | 'too-hard' | 'no-variable' | 'diverges' };

export type MatrixOp = 'determinant' | 'inverse' | 'solve' | 'multiply' | 'add' | 'subtract' | 'transpose' | 'rank' | 'eigen';
export interface MatrixTask {
  op: MatrixOp;
  /** As typed: "2", "-1/3" or "0.5". Empty is 0. */
  a: string[][];
  /** The second matrix, or one column for `solve`. */
  b?: string[][];
}
export interface MatrixGrid {
  cells: MathNode[][];
  /** Draw a line before this column, as in [A | B]. */
  bar?: number;
}
export interface MatrixStep {
  /** Names a line of text in the tool. */
  rule: string;
  /** Row operations, such as "R₂ → R₂ − 3R₁". The same in every language. */
  ops?: string[];
  grid?: MatrixGrid;
  math?: MathNode;
}
export type MatrixAnswer =
  | {
    ok: true;
    grid?: MatrixGrid;
    number?: MathNode;
    /** x₁ = 2 and so on. */
    values?: MathNode[];
    eigen?: { value: MathNode; about?: number; vectors: MathNode[][] }[];
    note?: 'no-inverse' | 'no-solution' | 'endless' | 'no-vectors';
    steps: MatrixStep[];
  }
  | { ok: false; reason: 'number' | 'square' | 'same-size' | 'inner-size' | 'one-column' | 'too-big' | 'too-hard' };

export type Distribution = 'normal' | 't' | 'chi2' | 'f' | 'binomial' | 'poisson';
/** Lists hold numbers only: the tool leaves out empty cells, in pairs where rows belong together. */
export type StatsTask = { /** Confidence, 0.95 when left out. */ level?: number } & (
  | { op: 'describe'; x: number[] }
  /** One list against a fixed average, two separate groups (Welch), or the same people twice. */
  | { op: 't-one'; x: number[]; mean: number }
  | { op: 't-two' | 't-paired'; x: number[]; y: number[] }
  | { op: 'mann-whitney' | 'wilcoxon'; x: number[]; y: number[] }
  | { op: 'anova' | 'kruskal'; groups: number[][] }
  | { op: 'chi-table'; table: number[][] }
  | { op: 'chi-fit'; observed: number[]; expected?: number[] }
  /** Two groupings of the same values. Groups are numbered. */
  | { op: 'anova-two'; y: number[]; a: number[]; b: number[] }
  /** One list per time, the same people in the same order. */
  | { op: 'anova-repeated'; times: number[][] }
  /** `y` is 1 for yes and 0 for no. */
  | { op: 'logistic'; y: number[]; x: number[][] }
  | { op: 'correlate'; x: number[]; y: number[] }
  | { op: 'regress'; y: number[]; x: number[][] }
  /** One list of answers per question. */
  | { op: 'reliability'; items: number[][] }
  /** Relative Importance Index: how high each question scores out of `top`. */
  | { op: 'importance'; items: number[][]; top: number }
  | { op: 'below'; dist: Distribution; params: number[]; at: number }
  /** The value that has this much probability below it. */
  | { op: 'value'; dist: Distribution; params: number[]; p: number }
  /** How many people to ask. `population` left out means very many. */
  | { op: 'sample-size'; margin: number; share: number; population?: number }
);
export interface StatsCheck {
  /** Such as "normal" or "equal-spread". */
  about: string;
  /** Which group or column, when there are several. */
  of?: number;
  ok: boolean;
  p?: number;
}
export type StatsAnswer =
  | {
    ok: true;
    /** Named numbers, such as t, df, p, low and high. */
    values: Record<string, number>;
    /** One line per group, column, pair or question. */
    rows?: Record<string, number>[];
    /** What the test takes for granted, and whether the data fits. */
    checks?: StatsCheck[];
  }
  | { ok: false; reason: 'too-few' | 'no-spread' | 'bad-input' | 'columns-repeat' | 'empty-cell' | 'separates' };

export interface PaperQuery {
  /** What the papers are about. May be empty when `author` is given. */
  topic: string;
  author?: string;
  /** About Nepal, by people working in Nepal, both, or only journals on Nepal Journals Online. */
  scope: 'both' | 'about' | 'by' | 'nepjol';
  /** Published this year or later. */
  since?: number;
  /** 1 for the first page. */
  page?: number;
}
export interface PaperAuthor {
  name: string;
  /** When the source gives them apart. */
  family?: string;
  given?: string;
}
export interface Paper {
  /** The DOI in small letters, or another address that never changes. */
  id: string;
  title: string;
  authors: PaperAuthor[];
  year?: number;
  kind: 'article' | 'chapter' | 'book' | 'thesis' | 'conference' | 'preprint' | 'report' | 'other';
  /** The journal, book or conference. */
  where?: string;
  volume?: string;
  issue?: string;
  pages?: string;
  doi?: string;
  /** The paper's own page. */
  url?: string;
  /** Where the whole text can be read without paying. */
  free?: { url: string; pdf: boolean };
  cited: number;
  abstract?: string;
  /** Someone who wrote it works in Nepal. */
  byNepal: boolean;
  nepjol: boolean;
  /** Withdrawn, or the journal is suspected of being a copy of a real one. */
  warning?: 'retracted' | 'hijacked';
}
export interface PaperResults {
  papers: Paper[];
  /** How the catalogues answered. "busy" means a daily or per-second limit. */
  sources: { name: string; state: 'ok' | 'busy' | 'failed'; found: number }[];
  more: boolean;
}

/** A stretch of typed text: spaces and marks as they are, or a romanized word with its Nepali spellings, likeliest first. */
export type TypedPart = string | { typed: string; choices: string[] };

export type OcrLanguage = 'nep' | 'eng';
export interface OcrInput {
  image: Blob;
  languages: OcrLanguage[];
  /** 0 to 1, for the progress bar. */
  onProgress?: (done: number) => void;
}

export type PdfEdit =
  | { op: 'join'; files: Uint8Array[] }
  /** Page numbers start at 1. */
  | { op: 'pick'; file: Uint8Array; pages: number[] }
  /** One JPEG or PNG on each page. `page` is in points; without it the photo is centred on A4. */
  | { op: 'photos'; photos: { bytes: Uint8Array; page?: [width: number, height: number] }[] };
export interface PdfRenderInput {
  file: Uint8Array;
  /** Starts at 1. */
  page: number;
  /** Width of the picture in pixels. */
  width: number;
}
export interface PdfPage {
  /** Pages in the whole document. */
  count: number;
  image: ImageData;
  /** Page size in points. */
  size: [width: number, height: number];
}

/** Any two-player game with nothing hidden. Every number is from the side of whoever moves next. */
export interface GameRules<State, Move> {
  moves(state: State): Move[];
  play(state: State, move: Move): State;
  /** Higher is better for the side to move. */
  score(state: State): number;
  over(state: State): boolean;
}
export interface GameInput {
  rules: GameRules<unknown, unknown>;
  state: unknown;
  /** How many moves to look ahead. */
  depth: number;
  /** Accept moves this much worse than the best, so easy levels make mistakes. */
  margin: number;
  /** The same seed always picks the same move. */
  seed: number;
}

/** A game for any number of players where some cards are hidden. */
export interface HiddenRules<State, Move> {
  moves(state: State): Move[];
  play(state: State, move: Move): State;
  over(state: State): boolean;
  /** Whose move it is, from 0. */
  turn(state: State): number;
  /** How well each player did. Higher is better. */
  scores(state: State): number[];
  /** Fills in what the player to move cannot see, in a way that fits what they know. `roll` gives 0 to 1. */
  guess(state: State, roll: () => number): State;
  /** A sensible move without looking ahead. */
  quick(state: State, roll: () => number): Move;
}
export interface CardInput {
  rules: HiddenRules<unknown, unknown>;
  /** Only what the player to move may know. */
  state: unknown;
  /** How many guesses to try. 0 takes the quick move. */
  tries: number;
  /** The same seed always picks the same move. */
  seed: number;
}

/** A sum that has no answer is still an answer, not an engine failure. */
export type ArithmeticAnswer =
  | { ok: true; /** Digits only, "-1234.5" */ decimal: string; /** "1/3" when it is not whole */ fraction?: string; exact: boolean }
  | { ok: false; reason: 'syntax' | 'divide-by-zero' | 'too-big' | 'no-answer' };

export interface EngineInfo {
  id: string;
  version: string;
  name: string;
  licence: string;
  /** 0 when it is part of the browser or the app shell. */
  downloadBytes: number;
}

export interface EngineInstance<S extends EngineSlot> {
  run(input: EngineIO[S]['in'], signal?: AbortSignal): Promise<EngineIO[S]['out']>;
  dispose?(): void;
}

export interface EngineAdapter<S extends EngineSlot = EngineSlot> {
  slot: S;
  info: EngineInfo;
  supports(device: DeviceInfo): boolean;
  load(): Promise<EngineInstance<S>>;
}

export interface SlotPolicy {
  default: string;
  /** Tried in order when the default cannot run. */
  fallback: string[];
}
export type EngineConfig = Record<EngineSlot, SlotPolicy>;

export interface EngineRunner {
  run<S extends EngineSlot>(
    slot: S,
    input: EngineIO[S]['in'],
    signal?: AbortSignal,
  ): Promise<Result<EngineIO[S]['out']>>;
}

/* ---------- 3. Platform ---------- */

export interface DeviceInfo {
  kind: 'android' | 'ios' | 'desktop';
  /** Undefined when the browser does not say. */
  memoryGB?: number;
  gpu: boolean;
  saveData: boolean;
  standalone: boolean;
  /** Such as "ne-NP". */
  language: string;
}

export interface ListenOptions {
  /** Such as "ne-NP". */
  language: string;
  /** The words so far. They can still change. */
  onWords(text: string): void;
}
/** Why nothing was heard. "blocked" is no microphone permission, or no speech service in this browser. */
export type ListenProblem = 'blocked' | 'silent' | 'offline' | 'failed' | 'cancelled';
export interface Listening {
  /** Settles once, with the final words or the problem. */
  done: Promise<{ text: string } | { problem: ListenProblem }>;
  /** Stop listening and use what was heard so far. */
  finish(): void;
  /** Stop and throw it away. */
  cancel(): void;
}

export interface Platform {
  device: DeviceInfo;
  capabilities(): Set<Capability>;
  files: {
    /** With `camera`, a phone opens its camera straight away. */
    pick(options: { accept: string; multiple?: boolean; camera?: boolean }): Promise<File[]>;
    save(file: File): Promise<void>;
  };
  /** Calls back when another app hands files to Badda: Android's share sheet, or "Open with" on a computer. */
  onOpened(listener: (files: File[]) => void): void;
  /** Only works right after a tap or click. */
  copy(text: string): Promise<void>;
  share?: (files: File[]) => Promise<void>;
  /** Share a line of text or a link through the phone's own share sheet. */
  shareText?: (text: string) => Promise<void>;
  /** Badda's own small server. Missing when the site was built without one. Nothing goes to it unless the person presses a button that says so. */
  server?: {
    /** Such as "https://badda.org". */
    origin: string;
    /** It can ask a language model which tool a request means. Only when the person switched that on. */
    helper: boolean;
    /** `path` starts after /api. Fails like fetch when there is no internet. */
    send(path: string, init?: RequestInit): Promise<Response>;
  };
  /** Speech to text. Missing where the browser has none. Only works right after a tap or click. */
  listen?: (options: ListenOptions) => Listening;
  /** Whether the device itself is set to dark, and when that changes. */
  dark: {
    now(): boolean;
    onChange(listener: () => void): void;
  };
  settings: {
    get(key: string): string | undefined;
    set(key: string, value: string): void;
  };
  /** Bigger things kept on this device, such as boards and their photos. Every call can fail, as in private browsing. */
  shelf: {
    get(key: string): Promise<unknown>;
    put(key: string, value: unknown): Promise<void>;
    /** Removes everything whose key starts with this. */
    drop(start: string): Promise<void>;
  };
  install: {
    /** Null when the browser has not offered an install prompt. */
    prompt(): (() => Promise<void>) | null;
    onChange(listener: () => void): () => void;
  };
}

/* ---------- 4. Result ---------- */

export interface Result<T> {
  value: T;
  /** Which engine produced this, so an answer can always be reproduced. */
  engine: Pick<EngineInfo, 'id' | 'version' | 'name'>;
}
