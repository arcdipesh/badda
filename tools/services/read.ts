/** Which service a sentence is about, and whether an address is the government's. */
const edge = (words: string) => new RegExp(`(?<![\\p{L}\\p{M}])(?:${words})`, 'iu');
/** The first that matches decides, so the narrow ones stand first. */
const TOPICS: [id: string, words: RegExp][] = [
  ['nid', edge('national id|national identity|nid\\b|n\\.i\\.d|rast?ri?y[ao] parich?ay|राष्ट्रिय परिचय')],
  ['police', edge('police (?:report|clearance|character)|pcc\\b|prahari (?:report|pratibedan|pratiwedan)|chal ?chalan|पुलिस रिपोर्ट|प्रहरी (?:रिपोर्ट|प्रतिवेदन)|चालचलन')],
  ['licence', edge('licen[cs]e|lisen[cs]e?|laisen[sc]e?|driving test|trial (?:date|form)|sawari chalak|bluebook|लाइसेन्स|सवारी चालक|ब्लुबुक')],
  ['citizenship-copy', edge('(?:nagari[kt]ta|nagarikta|citizenship|नागरिकता)(?:.*)(?:harayo|haraye?ko|lost|copy|pratilipi|chya?tiy|हरा|प्रतिलिपि|च्यात)')],
  ['citizenship', edge('nagari[kt]ta|citizenship|नागरिकता')],
  ['passport', edge('pass?port|rahadani|raahadani|राहदानी|पासपोर्ट')],
  ['pan', edge('pan (?:card|number|no|darta|registration|banau|kasari|ko)|income tax|kar tirn|tax (?:tirn|pay|clearance|office)|\\bird\\b|प्यान|कर तिर')],
  ['labour', edge('shram (?:swikriti|sweekriti|sikriti|permit)|labou?r (?:permit|approval)|re-?entry permit|feims|baideshik rojgar|श्रम स्वीकृति|वैदेशिक रोजगार')],
  ['noc', edge('noc\\b|no objection|एनओसी')],
  ['attestation', edge('attest|consular|kansular|notary ra|paramanikaran|कन्सुलर|प्रमाणीकरण')],
  ['loksewa', edge('lok ?s[ae][wv]a|psc\\b|kharidar|subba ko|nayab subba|लोक ?सेवा|खरिदार')],
  ['naksa', edge('naks[hy]?a pas|building permit|ghar(?:ko)? naks[hy]?a|नक्सा पास|नक्शा पास')],
  ['house-tax', edge('ghar ?-?jagga (?:ko )?kar|sampat?ti (?:ko )?kar|property tax|house tax|malpot (?:ko )?kar|land tax|घर ?-?जग्गा कर|सम्पत्ति कर|मालपोत कर')],
  ['electricity', edge('bijuli|bidyut|electricity|nea (?:office|meter|bill)|बिजुली|विद्युत')],
  ['land', edge('mero ?kitta|lal ?purja|malpot|naksa print|jagga ko (?:naksa|bibaran|record)|मेरो ?कित्ता|लालपुर्जा|मालपोत')],
  ['company', edge('company (?:darta|register|registration|kholn)|compan(?:y|i) darta|ocr office|register a company|कम्पनी दर्ता')],
  ['voter', edge('voter|matadata|matdata|मतदाता')],
  ['nagarik', edge('nagarik app|नागरिक एप')],
  ['complaint', edge('hello sarkar|complain to the government|sarkar lai gunaso|हेलो सरकार')],
  ['birth', edge('birth (?:certificate|registration)|janma ?-?darta|जन्म ?-?दर्ता')],
  ['death', edge('death (?:certificate|registration)|m[ir]+i?tyu ?-?darta|मृत्यु ?-?दर्ता')],
  ['marriage', edge('marriage (?:certificate|registration)|(?:bibaha|bivaha|biwaha|biha|bihe|vivah) ?-?darta|court marriage|विवाह ?-?दर्ता|बिहे ?दर्ता')],
  ['migration', edge('basai ?-?sarai|migration certificate|बसाइँ? ?-?सराइ|बसाई ?-?सराई')],
  ['divorce', edge('divorce (?:registration|certificate|darta|kasari|garna)|sambandha? bich?ch?hed|सम्बन्ध ?विच्छेद')],
  ['dao', edge('jilla prash?asan|cdo (?:office|karyalaya?)|district administration|जिल्ला प्रशासन|सिडियो')],
  ['ward', edge('ward (?:office|karyalaya|karyalay)|wada karyalaya?|वडा कार्यालय')],
];
export const topic = (raw: string) => TOPICS.find(([, words]) => words.test(raw))?.[0];

/** Anything in one piece that has a dot between letters. All of it is read: a cheat hides the real name at the end. */
const ADDRESS = /(?:https?:\/\/\S+|\S*[\p{L}\p{N}-]\.\p{L}{2,}\S*)/iu;
export interface Checked { host: string; official: boolean; /** State-owned, with a name of its own. */ state?: boolean }
/** Owned by the state, though the name does not end in .gov.np. Each one needs a reason in docs/decisions. */
const STATE = /(^|\.)nea\.org\.np$/;
/**
 * Only the end of the name counts: "nepalpolice.gov.np.report.com" belongs to whoever owns report.com.
 * Names ending in .gov.np are given out to government offices only.
 */
export function checkAddress(raw: string): Checked | null {
  const found = ADDRESS.exec(raw)?.[0].replace(/^[(<["'“‘]+|[)>\]"'”’,;!?।]+$/gu, '');
  if (!found) return null;
  try {
    // The browser's own rules decide what the name is, including "https://nepal.gov.np@bad.com".
    const host = new URL(/^https?:/i.test(found) ? found : `https://${found}`).hostname.replace(/\.$/, '');
    if (STATE.test(host)) return { host, official: true, state: true };
    return host.includes('.') ? { host, official: /(^|\.)gov\.np$/.test(host) } : null;
  } catch { return null; }
}
const ASKS = /official|offici|sarkari|sarkar ko|fake|nakkali|real|genuine|asli|thag|scam|safe|sahi ho|thik ho|bharosa|आधिकारिक|सरकारी|नक्कली|असली|ठग|साँचो/iu;
/** "Is this site real? https://…" */
export const asksAddress = (raw: string) => ASKS.test(raw) && !!checkAddress(raw);

/** Papers as files belong to the photo and PDF tools, letters to the letter tool. */
const OTHER = /photo|scan|pdf|\bkb\b|\bmb\b|compress|crop|resize|size|background|nibedan|niwedan|निवेदन|फोटो|स्क्यान/iu;
export function claimService(raw: string): number {
  if (asksAddress(raw)) return 0.95;
  if (OTHER.test(raw)) return 0;
  if (topic(raw)) return 0.88;
  return /(?<!\p{L})(?:sarkari (?:sewa|kaam|office|website|site)|government (?:service|office|website))|सरकारी (?:सेवा|काम|कार्यालय)/iu.test(raw) ? 0.8 : 0;
}
