import type { Platform } from '@badda/core';

/** What can be shared, by the end of its name. Nothing that a phone or computer would run. */
const KINDS: Record<string, string> = {
  jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', heic: 'image/heic', pdf: 'application/pdf', txt: 'text/plain', csv: 'text/csv',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
};
export const ACCEPT = Object.keys(KINDS).map((end) => `.${end}`).join(',');
/** The type to save a file as, or undefined when it may not be shared. The sender's own word for it is never used. */
export const kindOf = (name: string): string | undefined => KINDS[/\.([a-z0-9]+)$/i.exec(name)?.[1]?.toLowerCase() ?? ''];
/** Drops folders, control characters and the marks that make a name read backwards. */
export const safeName = (name: string) => name.replace(/^.*[/\\]/, '').replace(/[\p{Cc}\p{Cf}<>:"|?*]/gu, '').trim().slice(-120) || 'file';

export const MOST_BYTES = 10 * 1024 * 1024;
export const DAYS = [1, 3, 7] as const;

/** `owner` proves to the server that this phone made the link, so it can take it down. */
export interface Link { id: string; key: string; owner: string; name: string; until: number }

/** The part after # never goes to a server, so the key stays between the people who have the link. */
export const address = (origin: string, { id, key }: Pick<Link, 'id' | 'key'>) => `${origin}/#/t/share/${id}.${key}`;
export function readLink(text: string): { id: string; key: string } | null {
  const [, id, key] = /^([\w-]{22})\.([\w-]{43})$/.exec(text) ?? [];
  return id && key ? { id, key } : null;
}

const KEPT = 'share.links';
export function myLinks(platform: Platform, now: number): Link[] {
  try {
    const links = JSON.parse(platform.settings.get(KEPT) ?? '[]') as Link[];
    return links.filter((l) => l.until > now && readLink(`${l.id}.${l.key}`));
  } catch {
    return [];
  }
}
export const keepLinks = (platform: Platform, links: Link[]) => platform.settings.set(KEPT, JSON.stringify(links.slice(0, 100)));
