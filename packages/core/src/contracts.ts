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

export type Capability = 'camera' | 'share' | 'online';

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
  /** Phrases people type. They train the router AND test it. The first is shown as a hint. */
  examples: string[];
  engines: EngineSlot[];
  /** The tool is hidden on devices without these. */
  needs?: Capability[];
  /**
   * How sure the tool is that a phrase is its own, 0 to 1, from its shape and not its words:
   * "25 * 4" or "2081-05-12". Checked before the intent engine.
   */
  claims?: (query: CleanQuery) => number;
  /** Pull values such as sizes and units out of the query. */
  readSlots?: (query: CleanQuery) => Slots;
  /** Lazy, so a tool nobody opens costs nothing. */
  load: () => Promise<Tool>;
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
  ctx: ToolContext;
  lang: Lang;
  /** Ask Badda to say a line from data/replies.json. */
  say: (key: string, values?: Record<string, string>) => void;
}

/* ---------- 2. Engine ---------- */

/** One entry per slot: what goes in and what comes out. */
export interface EngineIO {
  intent: { in: IntentInput; out: IntentMatch[] };
  'image-codec': { in: ImageEncodeInput; out: Blob };
  arithmetic: { in: { expression: string }; out: ArithmeticAnswer };
  algebra: { in: AlgebraTask; out: AlgebraAnswer };
  ocr: { in: OcrInput; out: { text: string; /** 0 to 100 */ confidence: number } };
  cutout: { in: { image: ImageData }; out: CutoutMask };
  heic: { in: { file: Blob }; out: ImageData };
  'scan-edges': { in: { image: ImageData }; out: { corners: Corner[]; /** 0 to 1 */ confidence: number } | null };
  qr: { in: { image: ImageData }; out: string | null };
  'pdf-edit': { in: PdfEdit; out: Uint8Array };
  'pdf-render': { in: PdfRenderInput; out: PdfPage };
  'game-ai': { in: GameInput; out: unknown };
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

export interface Platform {
  device: DeviceInfo;
  capabilities(): Set<Capability>;
  files: {
    /** With `camera`, a phone opens its camera straight away. */
    pick(options: { accept: string; multiple?: boolean; camera?: boolean }): Promise<File[]>;
    save(file: File): Promise<void>;
  };
  /** Only works right after a tap or click. */
  copy(text: string): Promise<void>;
  share?: (files: File[]) => Promise<void>;
  settings: {
    get(key: string): string | undefined;
    set(key: string, value: string): void;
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
