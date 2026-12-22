/**
 * Locks a file so that only someone with the key can open it. AES-GCM, 256 bits, made by the browser itself.
 * Layout: one version byte, 12 random bytes, then the locked part: name length (2 bytes), name, file.
 */
const VERSION = 1;
const IV = 12;

const toText = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const fromText = (text: string) => Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

/** Random letters, for keys and for proving that a link is yours. */
export const secretWord = (bytes = 32) => toText(crypto.getRandomValues(new Uint8Array(bytes)));
export const fingerprint = async (text: string) => toText(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))));

const use = (key: string, purpose: 'encrypt' | 'decrypt') => crypto.subtle.importKey('raw', fromText(key), 'AES-GCM', false, [purpose]);

/** Makes a new key, unless it gets one. */
export async function sealFile(name: string, file: Uint8Array, key = secretWord()): Promise<{ sealed: Uint8Array; key: string }> {
  const label = new TextEncoder().encode(name).slice(0, 65_535);
  const inside = new Uint8Array(2 + label.length + file.length);
  inside.set([label.length >> 8, label.length & 255]);
  inside.set(label, 2);
  inside.set(file, 2 + label.length);
  const iv = crypto.getRandomValues(new Uint8Array(IV));
  const locked = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await use(key, 'encrypt'), inside));
  const sealed = new Uint8Array(1 + IV + locked.length);
  sealed[0] = VERSION;
  sealed.set(iv, 1);
  sealed.set(locked, 1 + IV);
  return { sealed, key };
}

/** Throws when the key is wrong or anything in the file was changed. */
export async function openSealed(sealed: Uint8Array, key: string): Promise<{ name: string; file: Uint8Array<ArrayBuffer> }> {
  if (sealed[0] !== VERSION) throw new Error('unknown version');
  const inside = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: sealed.slice(1, 1 + IV) }, await use(key, 'decrypt'), sealed.slice(1 + IV)));
  const length = (inside[0]! << 8) | inside[1]!;
  return { name: new TextDecoder().decode(inside.slice(2, 2 + length)), file: inside.slice(2 + length) };
}
