import type { Lang, Localized, Register } from './contracts';

/** One drawing of Badda for each, in brand/mascot. */
export const MOODS = ['ready', 'thinking', 'working', 'explaining', 'done', 'not-sure', 'sorry', 'offline', 'won'] as const;
export type Mood = (typeof MOODS)[number];
export type Reply = { mood: string } & Record<Register, Localized>;
export type ReplyBank = Record<string, Reply>;

/** The line Badda says, with {placeholders} filled in. */
export function reply(
  bank: ReplyBank, key: string, register: Register, lang: Lang, values: Record<string, string> = {},
): string {
  const entry = bank[key];
  if (!entry) throw new Error(`No reply line for "${key}" in data/replies.json`);
  return entry[register][lang].replace(/\{(\w+)\}/g, (whole, name: string) => values[name] ?? whole);
}
