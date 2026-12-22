/**
 * Words that are written the same in Roman letters and differently in Nepali.
 * Only the words beside them can tell which is meant.
 */
const JOINER = /^(ra|ani|tara|ki|bhane|bhani|kinaki|aba|aja|aaja|hijo|bholi|hami|la|ho|haina|oi|hajur|tyasaile|ajhai|jaba|taba)$/;
const DRINK = /^(khau|khaau|khana|khane|khayo|khayau|khaye|khais|khanchu|khanchhu|khancha|khanchha|khanu|piu|piun|piune|piyo|piye|piyau|pina|pinu|parcha|parchha|paryo|parne|pareko|pardai|umal\w*|tatau\w*|lyau\w*|lyai\w*|deu|dinus|chaiyo|chahiyo|aayo|aaudaina|sakiyo|siddhiyo|bharna|bharnu)$/;
const WATER = /^(tato|taato|chiso|khane|khanne|safa|nun|ek|dherai|thorai|gilas|glass|bottle|botal|dhara|ko|umaleko)$/;

/** The likelier reading in this place, or null when the usual order is fine. */
export function inContext(word: string, before: string | undefined, after: string | undefined): string | null {
  const w = word.toLowerCase(), b = before?.toLowerCase(), a = after?.toLowerCase();
  // "ma ghar janchu" is I; "ghar ma" is in.
  if (w === 'ma') return !b || JOINER.test(b) ? 'म' : 'मा';
  if (w === 'pani') return (a && DRINK.test(a) && !/^(ma|timi|u|hami|tapai|yo|tyo)$/.test(b ?? '')) || (b && WATER.test(b)) || !b ? 'पानी' : 'पनि';
  return null;
}
