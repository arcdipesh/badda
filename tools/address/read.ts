/** What a sentence asks about an address. Which words are the place's name is found out in places.ts, where the names are. */
const edge = (words: string) => new RegExp(`(?<![\\p{L}\\p{M}])(?:${words})(?![\\p{L}\\p{M}])`, 'iu');
const OLD = edge('pura[a]?no|sa+bik(?:ko)?|old|former|pahile?ko|साविक(?:को)?|साबिक(?:को)?|पुरानो|पहिलेको');
const NEW = edge('na?ya+|ha+l(?:e)?(?: ?ko)?|ah?ile(?: ?ko)?|new|current|today.?s|नयाँ|नया|हाल(?:को)?|अहिले(?:को)?');
const PLACE = edge('thega+na+|address|wada|ward|pa+lika+|(?:nagar|gau[n]?)[ -]?pa+lika+|municipality|ठेगाना(?:को)?|वडा|पालिका|नगरपालिका|गाउँपालिका|नगरपालिकामा|गाउँपालिकामा');
const VDC = edge('ga ?[bvw]i ?sa?(?: ?ko| ?ma)?|ga+[bvw]is(?:ko|ma)?|v\\.? ?d\\.? ?c\\.?s?|village development committee|गाविस(?:को|मा)?|गा\\. ?वि\\. ?स\\.?(?:को|मा)?');
const WHICH = edge('kun (?:nagar|gau[n]? ?)?pa+lika+(?: ma)?|which (?:rural )?(?:municipality|palika)|कुन (?:नगर|गाउँ)?पालिका(?:मा)?');
/** From today's ward back to the old places. */
const BACK = edge('kun (?:ga ?[bvw]i ?sa?|ga+[bvw]isa?|vdc)|which (?:old )?(?:vdc|village)s?|कुन (?:साविक )?(?:गाविस|गा\\. ?वि\\. ?स\\.?)');
/** Letters, papers, web and mail addresses belong to others. */
const OTHER = /ni[vbw]h?edh?an|निवेदन|sifaris|सिफारिस|pramanit|प्रमाणित|photo|फोटो|scan|pdf|e-?mail|इमेल|web ?site|वेबसाइट|https?:|\bip\b|\burl\b/iu;

export const asksBack = (raw: string) => BACK.test(raw);
export function claimAddress(raw: string): number {
  if (OTHER.test(raw)) return 0;
  if ((OLD.test(raw) || NEW.test(raw)) && /thega+na|address|ठेगाना/iu.test(raw)) return 0.93;
  if (VDC.test(raw) || WHICH.test(raw) || BACK.test(raw)) return 0.91;
  return OLD.test(raw) && PLACE.test(raw) ? 0.9 : 0;
}

/** Words that are about the question, never the name of a place. */
const PLAIN = new Set((
  'mero my the is was were what which where now in of for to at from and or a an new naya nayaa naye old purano puraano sabik saabik sabikko former formerly ahile ahileko aile ailey ahiley hal haal hale haalko halko aba aja aaja aajako today todays s current '
  + 'pahila pahile pahileko paila earlier before ko ka ki ma lai le ra ta ho hola cha chha chan thiyo tiyo bhayo bhako parcha parchha pareko parne garyo kun kuna kaha kahan kati ke k vdc vdcs v d c gabisa gavisa gawisa gabis gavis gaabis gaabisa gaavisa ga gaa bi vi wi sa village development committee '
  + 'ward wards wada woda no num number nambar palika paalika nagarpalika nagar gaupalika gaunpalika gaaupalika gau gaun municipality rural metropolitan sub city mahanagarpalika upamahanagarpalika mahanagar upamahanagar np district jilla zilla jillako province pradesh '
  + 'thegana theganaa thegaana address addresses place called find khoja khojideu khojdeu dekhau dekhaideu bhana bhanideu bhanna convert change badla badaldeu show tell me i please plz hajur do does did belong belongs become became '
  + 'साविक साविकको साबिक साबिकको पुरानो पहिलेको पहिला पहिले हाल हालको अहिले अहिलेको आज आजको नयाँ नया अब को का की मा लाई ले र त हो होला छ छन् थियो भयो भएको पर्छ परेको पर्ने कुन कहाँ के मेरो हाम्रो गाविस गाविसको गाविसमा गा वि स गाउँ विकास समिति वडा नं न नम्बर नंबर पालिका पालिकामा नगरपालिका नगरपालिकामा नगरपालिकाको गाउँपालिका गाउँपालिकामा महानगरपालिका उपमहानगरपालिका महानगर उपमहानगर जिल्ला जिल्लाको प्रदेश ठेगाना ठेगानाको खोज खोजिदेऊ भन देखाऊ'
).split(' '));
export interface Asked { words: string[]; ward?: number; back: boolean; town: boolean }
/** "Imadol gabisa wada no 5 ko hal ko thegana": the words that may name the place, and the ward. */
export function readAddress(raw: string): Asked {
  const text = raw.normalize('NFC').toLowerCase().replace(/[०-९]/g, (d) => String(d.charCodeAt(0) - 0x0966)).replace(/(?:20[5-8]\d|19\d\d)/g, ' ');
  const all = text.match(/\d+|[\p{L}\p{M}]+/gu) ?? [], numbers = all.filter((w) => /^\d{1,2}$/.test(w)).map(Number).filter((n) => n > 0 && n < 36);
  // The number after the word "ward", or else the last one.
  const said = /(?:ward|wada|woda|वडा)\D{0,10}?(\d{1,2})(?!\d)/iu.exec(text), ward = said ? Number(said[1]) : numbers.at(-1);
  return { words: all.filter((w) => !/^\d/.test(w) && !PLAIN.has(w)), ...(ward && ward < 36 ? { ward } : {}), back: asksBack(raw), town: /municipality|(?<!gau ?|gaun ?|गाउँ)(?:nagar ?palika|नगरपालिका)/iu.test(raw) };
}
