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
}

export interface Platform {
  device: DeviceInfo;
  capabilities(): Set<Capability>;
  files: {
    pick(options: { accept: string; multiple?: boolean }): Promise<File[]>;
    save(file: File): Promise<void>;
  };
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
