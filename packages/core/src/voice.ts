import type { Lang, Localized, Register } from './contracts';

export type ReplyBank = Record<string, Record<Register, Localized>>;

/** The line Badda says, with {placeholders} filled in. */
export function reply(
  bank: ReplyBank, key: string, register: Register, lang: Lang, values: Record<string, string> = {},
): string {
  const entry = bank[key];
  if (!entry) throw new Error(`No reply line for "${key}" in data/replies.json`);
  return entry[register][lang].replace(/\{(\w+)\}/g, (whole, name: string) => values[name] ?? whole);
}
