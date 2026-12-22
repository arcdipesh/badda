import type { Slots } from '@badda/core';

/** "mero naam ram ho lai nepali ma lekha" and "type mero naam ram ho in nepali" carry the words to change. */
export function readTyping(raw: string): Slots {
  const text = raw.trim();
  const found = /^(.{2,}?)\s+lai\s+nepali\s*ma\s+(?:lekh\w*|type?|badal\w*|badla\w*)/i.exec(text)
    ?? /^(?:type|write)\s+(.{2,}?)\s+in\s+nepali\b/i.exec(text)
    ?? /^nepali\s*ma\s+(?:lekha|type)\s*:\s*(.{2,})$/i.exec(text);
  const words = found?.[1]!.replace(/^["'“]|["'”]$/g, '');
  // "yo lai nepali ma lekha" points at something; it is not the text.
  return words && !/^(yo|yes|tyo|esto|this|it|text|romani[sz]ed( nepali)?|english)$/i.test(words) ? { text: words } : {};
}
