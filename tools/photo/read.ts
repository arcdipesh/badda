import { plainDigits, type CleanQuery, type Slots } from '@badda/core';

const FORMATS: Record<string, string> = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };

/** 35 by 45 mm at 300 dots an inch. */
export const PASSPORT = { width: 413, height: 531 };
/** Whole words, in both scripts. */
const words = (list: string) => new RegExp(`(?<![\\p{L}\\p{M}])(?:${list})(?![\\p{L}\\p{M}])`, 'iu');
const TURN = /(?<![\p{L}\p{M}])(rotate|turn(?!.*\b(?:into|background|bg|white|blue|black|gr[ae]y|colou?r)\b)|ghuma\p{L}*|घुमा[\p{L}\p{M}]*)(?![\p{L}\p{M}])/iu, LEFT = /left|baya|debre|बायाँ|देब्रे/i, OVER = /180|upside|ulto|ultai|उल्टो/i;

/** These belong to other tools: "background blur gara", "kagaj clear banau". */
const OTHERS = words('background|back ground|bg|byak\\p{L}*|pachh?adi|ब्याक[\\p{L}\\p{M}]*|पृष्ठभूमि|पछाडि[\\p{L}\\p{M}]*|pdf|scan\\p{L}*|स्क्यान|kagaj|कागज[\\p{L}\\p{M}]*|documents?|text|akshar|अक्षर|qr');
const CROP = words('crop\\p{L}*|trim|kaat\\p{L}*|katideu|katidinu\\p{L}*|katnu|katera|क्रप|काट[\\p{L}\\p{M}]*');
const SQUARE = words('square|chaukos?h?|chaukor|वर्गाकार|चौकोर|स्क्वायर'), SHAPE = /(?<!\d)([1-9]\d?)\s*:\s*([1-9]\d?)(?!\d)/;
const FLIP = words('flip\\p{L}*|mirror\\p{L}*|aina|ऐना[\\p{L}\\p{M}]*|फ्लिप|मिरर'), UPRIGHT = words('vertical\\p{L}*|upside|tala ?mathi|माथि ?तल|तलमाथि');
const BRIGHT = words('bright\\p{L}*|lighten|lighter|ujy?yalo|ujjy?alo|ujj?walo?|chamkilo|उज्यालो|उज्ज्वल|चम्किलो|ब्राइट[\\p{L}\\p{M}]*'), DIM = words('dark\\p{L}*|dim|andhy?aro|adhy?aro|अँध्यारो|अध्यारो|अन्ध्यारो|डार्क');
/** "Photo dark chha" is a complaint, so it wants the opposite. */
const COMPLAINT = /too (dark|bright|dim)|(dark|andhy?aro|adhy?aro|bright)( \p{L}+)? (chh?a|bhayo|aayo|ayo)\b|(अँध्यारो|अध्यारो|डार्क) (छ|भयो|आयो)/iu;
const LESS = words('ghata\\p{L}*|kam|less|lower|reduce|decrease|down|hatau?\\p{L}*|remove|घटा[\\p{L}\\p{M}]*|कम|हटा[\\p{L}\\p{M}]*');
const CONTRAST = words('contrast|कन्ट्रास्ट'), COLOUR = words('saturat\\p{L}*|vivid|colou?rful|rang(?:in|een|ilo)|रङ्गीन|रंगीन|रङ्गिन');
const GREY = /black\s*(?:and|&|n|ra|-)?\s*white|(?<!\p{L})b\s*&\s*w(?!\p{L})|gr[ae]y\s*scale|monochrome|(?<!\p{L})kalo\s*(?:ra\s*)?seto|कालो\s*(?:र\s*)?सेतो|श्यामश्वेत/iu, SEPIA = words('sepia|vintage|सेपिया');
const WARM = words('warm\\p{L}*|nyano|न्यानो'), COOL = words('cool\\p{L}*|chiso|चिसो');
const BLUR = words('blur\\p{L}*|dhamilo|धमिलो|ब्लर'), SHARP = words('sharp\\p{L}*|unblur|deblur|clear\\p{L}*|crisp|prasta|safa|प्रस्ट|सफा|क्लियर|सार्प'), BLURRY = /blurr?y|unblur|deblur|(blur|dhamilo|ब्लर|धमिलो)( \p{L}+)? (chh?a|bhayo|aayo|ayo|hata\p{L}*|छ|भयो|हटा[\p{L}\p{M}]*)|(remove|fix|less) (the )?blur/iu;
const AUTO = words('enhance\\p{L}*|improve|auto\\p{L}*|ramro|sundar|better|beautiful|राम्रो|सुन्दर'), EDIT = words('edit\\p{L}*|filters?|adjust\\p{L}*|straighten|tilt|sidha|sojho|एडिट|फिल्टर|सिधा|सोझो');

const NAME = 'naam|name|नाम', DATE = 'miti|date|मिति', PUT = '(?:lekh|likh|rakh|hal)(?:a|nus?|na|era|i?deu|i?dinus?|i?dinuhos|nuhos)?|thap(?:nus?|na|era|i?deu|i?dinus?|i?dinuhos)|add|put|write|(?:लेख|राख|हाल|थप)(?:्नुस्?|्नुहोस्|्न|ेर|िदेऊ|िदेउ|िदिनुस्?|िदिनुहोस्)?';
const HAS_NAME = words(NAME), HAS_DATE = words(DATE), WRITE = words(PUT), LETTERS = words('text|akshar|अक्षर|टेक्स्ट'), DAY = /(?<!\d)\d{4}([-/.])\d{1,2}\1\d{1,2}(?!\d)/;
/** Where a name ends: "naam Ram Thapa ra miti lekhideu". */
const AFTER_NAME = new RegExp(`(?<![\\p{L}\\p{M}])(?:${PUT}|${DATE}|ra|and|with|on|in|to|ma|photo\\p{L}*|र|मा|फोटो[\\p{L}\\p{M}]*|aaja|today|आज|my|mero|मेरो|garnu|chh?a)(?![\\p{L}\\p{M}])|[\\d,।०-९]`, 'iu');
/** "Photo ma naam Ram Thapa ra miti lekhideu". The words `today` and `aaja` are for the page to fill in, in the calendar that was meant. */
export function readCaption(raw: string): Slots {
  const name = HAS_NAME.test(raw), date = HAS_DATE.test(raw);
  if (!(WRITE.test(raw) && (name || date || LETTERS.test(raw))) && !(name && date)) return {};
  const slots: Slots = { write: 1 }, quoted = /["“']([^"”']{2,60})["”']/.exec(raw)?.[1];
  const said = quoted ?? new RegExp(`(?<![\\p{L}\\p{M}])(?:${NAME})(?![\\p{L}\\p{M}])\\s*[:=-]?\\s*(.*)`, 'iu').exec(raw)?.[1]?.split(AFTER_NAME)[0]!.trim();
  if (said && said.split(/\s+/).length <= 5) slots.name = said;
  const day = DAY.exec(plainDigits(raw))?.[0];
  if (day) slots.date = day;
  else if (date) slots.date = /date/i.test(raw) ? 'ad' : 'bs';
  return slots;
}

/** "Ujyalo banau", "crop gara", "black and white": how the photo should look. Empty when the sentence is about something else. */
export function readLook(raw: string): Slots {
  const slots: Slots = readCaption(raw);
  // The rest of the sentence is what to write.
  if (slots.write || OTHERS.test(raw)) return slots;
  if (TURN.test(raw)) slots.turn = OVER.test(raw) ? 180 : LEFT.test(raw) ? 270 : 90;
  const shape = SHAPE.exec(plainDigits(raw)), sign = LESS.test(raw) ? -1 : 1;
  if (shape) slots.crop = `${shape[1]}:${shape[2]}`;
  else if (SQUARE.test(raw)) slots.crop = '1:1';
  else if (CROP.test(raw)) slots.crop = 'free';
  if (FLIP.test(raw)) slots.flip = UPRIGHT.test(raw) ? 'over' : 'across';
  if (GREY.test(raw)) slots.colour = -100;
  else if (SEPIA.test(raw)) [slots.colour, slots.warm] = [-100, 45];
  else if (COLOUR.test(raw)) slots.colour = 35 * sign;
  const bright = BRIGHT.test(raw), dim = DIM.test(raw);
  if (bright || dim) slots.light = (bright && dim) ? 30 : (bright ? 30 : -30) * (COMPLAINT.test(raw) ? -1 : sign);
  if (CONTRAST.test(raw)) slots.contrast = 25 * sign;
  if (WARM.test(raw)) slots.warm = 30 * sign;
  else if (COOL.test(raw)) slots.warm = -30 * sign;
  if (BLURRY.test(raw) || SHARP.test(raw)) slots.sharp = 45;
  else if (BLUR.test(raw)) slots.blur = 35;
  if (Object.keys(slots).length) return slots;
  if (AUTO.test(raw)) slots.look = 'auto';
  else if (EDIT.test(raw)) slots.look = 'edit';
  return slots;
}

/** "photo 300x400 100kb jpg": pixels, a size limit in KB, the format to save as, and how it should look. */
export function readPhoto({ raw, tokens }: CleanQuery): Slots {
  const at = tokens.findIndex((w, i) => i > 0 && (w === 'kb' || w === 'mb') && Number(tokens[i - 1]) > 0);
  const pixels = /(\d{2,5})\s*[x×*]\s*(\d{2,5})/i.exec(plainDigits(raw));
  const slots: Slots = readLook(raw), looks = Object.keys(slots).length > 0;
  if (at > 0) slots.kb = Math.round(Number(tokens[at - 1]) * (tokens[at] === 'mb' ? 1024 : 1));
  // "Brightness kam gara" is not about the size of the file.
  else if (!looks && tokens.includes('compress')) slots.less = 1;
  if (/passport[\s-]*(size|साइज)|पासपोर्ट\s*साइज/i.test(raw)) Object.assign(slots, PASSPORT);
  if (pixels) [slots.width, slots.height] = [Number(pixels[1]), Number(pixels[2])];
  // In "png lai jpg" the last one is the target.
  const format = tokens.filter((w) => w in FORMATS).at(-1);
  if (format) slots.format = FORMATS[format];
  return slots;
}

/** "photo 300x400 png" says what to do in values, not words. "Photo crop gara" names it. */
export function claimPhoto(query: CleanQuery): number {
  return query.tokens.includes('photo') && !query.tokens.includes('pdf') && Object.keys(readPhoto(query)).some((k) => k !== 'less') ? 0.85 : 0;
}

const UNDO = words('undo|firta|phirta|फिर्ता'), RESET = words('original|reset|pahilekai|paila ko jastai|सुरुको|पहिलेकै');
/** "Undo" and "original" about the photo on the screen. */
export const readBack = (raw: string): 'undo' | 'reset' | null => (raw.trim().split(/\s+/).length > 5 || OTHERS.test(raw) ? null : UNDO.test(raw) ? 'undo' : RESET.test(raw) ? 'reset' : null);
