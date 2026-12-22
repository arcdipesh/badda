/** Turns a sentence into something to do on the board. Rules only: the same words always do the same. */
import type { Kind, Look, Meaning, Tint } from './graph';

export interface Node { text: string; kids: Node[] }
export type Command =
  | { do: 'new'; look: Look; title: string; nodes: Node[] }
  | { do: 'chain'; names: string[]; look?: Look }
  | { do: 'look'; look: Look }
  | { do: 'join'; names: string[]; to: string[]; means: Meaning; back?: boolean; /** Said with a word for joining, not only "a needs b". */ sure: boolean }
  | { do: 'add'; nodes: Node[]; under?: string; kind?: Kind }
  | { do: 'remove'; names: string[] }
  | { do: 'rename'; name: string; to: string }
  | { do: 'tint'; names: string[]; tint: Tint }
  | { do: 'group'; by: string }
  | { do: 'gather'; names: string[]; as: string }
  | { do: 'tidy' | 'undo' | 'redo' | 'fresh' | 'clear' | 'whole' | 'picture' | 'text' }
  | { do: 'ask'; what: 'before' | 'after' | 'owner' | 'near' | 'order' | 'circle'; name: string }
  | { do: 'find'; name: string };

/** Whole words, in any script. */
const word = (words: string) => `(?<![\\p{L}\\p{M}\\p{N}])(?:${words})(?![\\p{L}\\p{M}\\p{N}])`;
const re = (pattern: string) => new RegExp(pattern, 'iu');

/** Nepali joins "to" and "into" to the word. */
const LOOKS: [Look, string][] = ([
  ['mind', 'mind ?-?maps?|mindmaps?|माइन्ड ?म्याप|माइण्ड ?म्याप'],
  ['flow', 'flow ?-?charts?|flow ?diagrams?|फ्लो ?चार्ट'],
  ['time', 'time ?-?lines?|टाइम ?लाइन|समयरेखा'],
] as [Look, string][]).map(([look, words]) => [look, `(?:${words})(?:मा|लाई)?`]);
const MAKE = 'create|make|draw|build|start|new|banau|banaau|banaunu|banauna|banaideu|banaidinu|banaidinus|banaidinuhos|banaunuhos|kora|korideu|बनाउ|बनाऊ|बनाइदेऊ|बनाइदेउ|बनाउनुहोस्|बनाइदिनुहोस्|नयाँ';
/** Said to Badda, not about the board. */
const ADDRESS = re(`^(?:${word('oi|oe|hey|hi|e|ok|okay|la|badda|bhai|dai|please|pls|kripaya|hajur|can you|could you|बड्डा|ओई|ए|ल|कृपया|हजुर')}[\\s,!:]*)+`);
const POLITE = re(`(?:[\\s,]*${word('please|pls|na|ta|hai|hola|plz|न|त|है')})+\\s*$`);
const DEU = 'deu|dinu|dinus|dinuhos|gara|gar|garnu|garnus|garnuhos|gardeu|gardinu|gardinus|gardinuhos|garideu|garidinus|गर|गरिदेऊ|गरिदेउ|गर्नुहोस्|गरिदिनुहोस्';

const tidy = (s: string) => s.trim().replace(/^["'“”‘’\s]+|["'“”‘’\s.!।,;:]+$/gu, '').replace(/^(?:the|a|an)\s+(?=\p{L})/iu, '').trim();
/** "a, b and c", "a ra b". Inside brackets nothing is split. */
export function names(text: string): string[] {
  const parts: string[] = [];
  let depth = 0, now = '';
  for (const c of text) {
    if ('([{'.includes(c)) depth++;
    if (')]}'.includes(c)) depth = Math.max(0, depth - 1);
    if (!depth && /[,;\n|،]/.test(c)) { parts.push(now); now = ''; } else now += c;
  }
  parts.push(now);
  const both = re(`\\s+(?:and|ra|&|र|अनि)\\s+(?![^(]*\\))`);
  // With commas, only the last part can hold an "and": "sand, gravel and stone". Without them, "and" is the comma.
  const last = parts.pop()!.replace(re('^\\s*(?:and|ra|र)\\s+'), '');
  return [...parts, ...last.split(both)].map(tidy).filter(Boolean);
}
/** "materials (cement, sand), labour" */
export function nodes(text: string): Node[] {
  return names(text).map((part) => {
    const m = /^(.+?)\s*[([{](.*)[)\]}]$/su.exec(part);
    return m ? { text: tidy(m[1]!), kids: nodes(m[2]!) } : { text: part, kids: [] };
  });
}
/** An indented list, or a plain one, from a text file or a paste. */
export function listed(text: string): Node[] {
  const top: Node[] = [], stack: { depth: number; node: Node }[] = [];
  for (const line of text.replace(/\t/g, '    ').split(/\r?\n/)) {
    if (!line.trim()) continue;
    const marks = /^\s*(#{1,6})\s/.exec(line), depth = marks ? marks[1]!.length - 100 : line.length - line.trimStart().length;
    const node = { text: line.trim().replace(/^(?:#{1,6}|[-*•+–]|\(?[\d०-९]{1,3}[.)])\s+/u, '').trim(), kids: [] };
    if (!node.text) continue;
    while (stack.length && stack.at(-1)!.depth >= depth) stack.pop();
    (stack.at(-1)?.node.kids ?? top).push(node);
    stack.push({ depth, node });
  }
  return top;
}

const COLOURS: [Tint, string][] = [
  ['sky', 'blue|sky|nilo|neelo|nila|नीलो|निलो'], ['sage', 'green|hariyo|haryo|hariya|हरियो'], ['rose', 'red|pink|rose|rato|raato|gulabi|रातो|गुलाबी'], ['plain', 'gr[ae]y|white|plain|clear|seto|khairo|सेतो|खैरो'],
];
const THESE = 'these|this|them|it|those|selected|yi|yini|yo|yeslai|yinlai|yinihar[uu]?|यी|यो|यसलाई|यिनीहरू';
/** "these three concepts" means what is selected. An empty list says so. */
const picked = (text: string) => re(`^(?:${THESE})(?:\\s+(?:\\p{N}+|two|three|four|five|all|both|dui|tin|teen|sabai|दुई|तीन|सबै))?(?:\\s+(?:things?|concepts?|ideas?|items?|bubbles?|cards?|notes?|kura|वटा|कुरा))?$`).test(text.trim());
const list = (text: string) => (picked(text) ? [] : names(text));

const ARROW = /\s*(?:->|=>|→|➔|>)\s*/;
const START = '(?:\\s+(?:called|named|about|of|for|on|on the topic of|titled))?';

/** Sentences of the form "a <verb> b". `back` when it reads from b to a. */
const SAYINGS: [words: string, means: Meaning, back?: boolean][] = [
  ['depends? on|relies on|needs?|requires?|waits? for', 'needs'],
  ['(?:is|are) part of|(?:is|are) under|belongs? to|(?:is|are) in', 'has', true],
  ['(?:is|are) (?:done|owned|led|run|managed|handled|checked) by', 'owns', true],
  ['owns?|manages?|leads?|handles?|checks?|approves?|supervises?|looks? after|(?:is|are) responsible for|is in charge of', 'owns'],
  ['comes? before|goes before|(?:is|are) before|before|then|leads? to|(?:is|are) followed by', 'then'],
  ['comes? after|goes after|(?:is|are) after|after|follows?', 'then', true],
  ['gives?|sends?|informs?|reports? to|passes to|feeds?', 'gives'],
  ['has|have|contains?|includes?|consists? of', 'has'],
  ['goes with|(?:is|are) (?:related|linked|connected) (?:to|with)|relates? to', 'with'],
];
/** Nepali puts the verb last: "bhuin ko lagi jagga chahinchha". */
const NEPALI: [pattern: string, means: Meaning, back?: boolean][] = [
  [`(.+?)(?:\\s+(?:lai|ko lagi|ko laagi)|\\s*(?:को लागि|का लागि|लाई))\\s+(.+?)\\s+(?:chahinchha|chahincha|chaincha|chainchha|chahinxa|chainxa|chahiyo|चाहिन्छ|चाहियो)`, 'needs'],
  [`(.+?)(?:\\s+(?:pachi|pachhi|paxi)|\\s*पछि)\\s+(.+?)(?:\\s+(?:garne|aaucha|aauchha|hunchha|huncha|गर्ने|आउँछ|हुन्छ))?`, 'then'],
  [`(.+?)(?:\\s+le|\\s*ले)\\s+(.+?)\\s+(?:herchha|hercha|herne|garchha|garcha|garne|sambhalchha|sambhalcha|हेर्छ|हेर्ने|गर्छ|गर्ने|सम्हाल्छ)`, 'owns'],
];

/** What is left when a sum is said in words. */
const SUM = new RegExp(word('add|jod|joda|jodnu|jodideu|plus|ma|ra|ko|and|to|जोड|मा|र|को'), 'giu');

export function read(raw: string): Command | null {
  // Arrow tips and line breaks carry meaning, so only the edges are cleaned.
  const text = raw.normalize('NFC').trim().replace(ADDRESS, '').replace(POLITE, '').trim();
  if (!text) return null;
  const has = (words: string) => re(word(words)).test(text), is = (pattern: string) => re(`^\\s*(?:${pattern})\\s*[.!?।]*$`).test(text);
  const match = (pattern: string) => re(`^\\s*(?:${pattern})\\s*[.!।]*$`).exec(text);
  let m: RegExpExecArray | null;

  /* ---- short ones ---- */
  if (is(`undo(?: (?:it|that|this|last))?|go back|firta|firta (?:leu|gara)|pahila ko jasto|अन्डु|फिर्ता(?: लेऊ| लेउ)?|पहिलाको जस्तो`)) return { do: 'undo' };
  if (is('redo(?: (?:it|that))?|do it again|रिडु')) return { do: 'redo' };
  if (is(`(?:(?:${MAKE})\\s+)?(?:a\\s+)?(?:new|another|blank|empty|naya|nayaa|arko|khali|नयाँ|अर्को|खाली)\\s+(?:canvas|board|page|बोर्ड)(?:\\s+(?:${MAKE}|kholideu|khola|खोल))?`)) return { do: 'fresh' };
  if (is(`(?:clear|empty|wipe|erase)(?: (?:the )?(?:board|all|everything|canvas))?|(?:delete|remove) (?:all|everything)|(?:sabai|sab|सबै)\\s*(?:hatau|hataideu|metau|metaideu|हटाऊ|हटाउ|मेटाऊ|मेटाउ|हटाइदेऊ)`)) return { do: 'clear' };
  if (is(`(?:tidy|clean|line|neaten)(?: (?:it|this|up|the board|everything|them))*|(?:auto ?-?)?(?:arrange|align)(?: (?:it|this|the board|everything|them|nicely))*|(?:ramrari\\s+|sabai\\s+)?(?:milau|milaau|milaideu|milaera rakha|milayera rakha)|(?:राम्ररी\\s+|सबै\\s+)?(?:मिलाऊ|मिलाउ|मिलाइदेऊ|मिलाएर राख)`)) return { do: 'tidy' };
  if (is('(?:show|see|zoom|fit)(?: (?:me|to|out|it|the|whole|full|all|everything|board))*|(?:sabai|pura) (?:dekhau|dekhaideu)|(?:सबै|पूरा) देखाऊ')) return { do: 'whole' };
  if (is(`(?:save|export|download|get|copy)(?: (?:it|this|the board|board))?(?: as)?(?: (?:a|an))? (?:text|list|outline)|(?:list|outline|text) (?:ma\\s+)?(?:${MAKE})`)) return { do: 'text' };
  if (is(`(?:save|export|download|share)(?: (?:it|this|the board|board|as|a|an|to))*(?: (?:picture|image|photo|png|jpg))?|(?:board|yo|yo board|yeslai)\\s*(?:lai|ko)?\\s*(?:photo|picture|png)\\s*(?:ma\\s+)?(?:${MAKE}|save(?: gara)?|jhika)|save (?:gara|gardeu)|सेभ(?: गर)?`)) return { do: 'picture' };

  /* ---- questions ---- */
  if (is(`(?:what|which)(?:'s| is| comes| goes| should (?:i|we) do)?(?: (?:one|thing))? (?:first|the order|the sequence)|(?:show )?(?:the )?(?:order|sequence)|in what order.*|pahila ke (?:garne|garnu parchha)|suru ma ke|पहिला के(?: गर्ने)?`)) return { do: 'ask', what: 'order', name: '' };
  if (is(`(?:any|is there an?|are there any|find|check(?: for)?|show)(?: \\S+)? ?(?:loops?|circles?|cycles?)`)) return { do: 'ask', what: 'circle', name: '' };
  const q = text.replace(/[?？।.]+\s*$/u, '').trim();
  if ((m = re(`^(?:what|which(?: things?)?|who)(?: all)? (?:depends? on|needs?|requires?|waits? for|(?:comes?|goes|is|are) after|happens after)\\s+(.+)$`).exec(q))) return { do: 'ask', what: 'after', name: tidy(m[1]!) };
  if ((m = re(`^(?:what (?:happens |waits? )?|k(?:e|ey)? hunchha )?if\\s+(.+?)\\s+(?:is|gets|runs|goes) (?:late|delayed|blocked|stuck)$`).exec(q))) return { do: 'ask', what: 'after', name: tidy(m[1]!) };
  if ((m = re(`^(.+?)\\s+(?:dhilo|dhila|ढिलो|ढिला)\\s*(?:bhayo|bhaye|bhae|भयो|भए|हुँदा)?\\s*(?:bhane|भने)?(?:\\s+(?:ke|k|के)\\s+(?:hunchha|huncha|हुन्छ))?$`).exec(q))) return { do: 'ask', what: 'after', name: tidy(m[1]!) };
  if ((m = re(`^what (?:does|do|must|should|is|are|comes?|goes|happens)\\s*(?:(.+?)\\s+(?:need|depend on|require|wait for)|(?:needed |required |done )?(?:before|for)\\s+(.+))$`).exec(q))) return { do: 'ask', what: 'before', name: tidy(m[1] ?? m[2]!) };
  if ((m = re(`^(.+?)(?:\\s+(?:lai|ko lagi|ko laagi)|\\s*(?:लाई|को लागि))\\s+(?:ke ke|k k|ke|k|के के|के-के|के)\\s+(?:chahinchha|chahincha|chaincha|chainchha|chahinxa|chainxa|चाहिन्छ)$`).exec(q))) return { do: 'ask', what: 'before', name: tidy(m[1]!) };
  if ((m = re(`^(?:who|kasle|कसले)\\s+(?:owns?|does|checks?|approves?|is (?:doing|responsible for|in charge of)|manages?|leads?|handles?|looks after)\\s+(.+)$`).exec(q) ?? re(`^(.+?)(?:\\s+lai|\\s*लाई)?\\s+(?:kasle|कसले)\\s+(?:garchha|garcha|garne|herchha|hercha|गर्छ|गर्ने|हेर्छ)$`).exec(q))) return { do: 'ask', what: 'owner', name: tidy(m[1]!) };
  if ((m = re(`^(?:what(?:'s| is| are)?|show(?: me)?(?: what is)?) (?:connected|linked|joined|related) (?:to|with)\\s+(.+)$`).exec(q))) return { do: 'ask', what: 'near', name: tidy(m[1]!) };
  if ((m = re(`^(?:find|where(?:'s| is| are)|show(?: me)?|go to|zoom (?:in )?(?:to|on))\\s+(.+)$`).exec(q) ?? re(`^(.+?)\\s+(?:kaha|kahan|khai|कहाँ|खै)\\s*(?:cha|chha|xa|छ)?$`).exec(q))) return { do: 'find', name: tidy(m[1]!) };

  /* ---- a whole new drawing, or another look for this one ---- */
  for (const [look, words] of LOOKS) {
    if (!has(words)) continue;
    // Everything that is not the kind of drawing and not a word for making it.
    const at = re(word(words)).exec(text)!, head = text.slice(0, at.index), tail = text.slice(at.index + at[0].length);
    if (re(word('into|turn|convert|change|switch|badla|badala|badal|बदल|बदलिदेऊ')).test(`${head} ${tail}`) && !/[:：,]/.test(tail)) return { do: 'look', look };
    const lead = tidy(head.replace(re(`^\\s*${word(`${MAKE}|draw|show|give|i want|i need`)}(?:\\s+(?:me|us))?`), '').replace(re(`${word('a|an|the|new|naya|नयाँ')}\\s*$`), '').replace(re(`${word('ko|को')}\\s*$`), '').replace(re(`(\\p{L})(?:ko|को)\\s*$`), (all, c: string) => (/को\s*$/u.test(all) ? c : all)));
    const [firstPart, ...more] = tail.replace(re(`^${START}\\b`), '').split(/[:：]|\s[-–—]\s/);
    let topic = firstPart!.replace(re(`^\\s*${word('called|named|about|of|for|on|titled')}`), '');
    let body = more.join(' ');
    const stop = re(`^(.*?)\\s*${word(`${MAKE}|${DEU}|chaiyo|chahiyo|चाहियो`)}\\s*$`).exec(topic);
    if (stop) topic = stop[1]!;
    if (!body && (m = re(`^(.*?)\\s+(?:with|using|having|from)\\s+(.+)$`).exec(topic))) [topic, body] = [m[1]!, m[2]!];
    let title = tidy(picked(lead) || picked(`${lead} diagram`) || re(`^(?:${THESE})\\b`).test(lead) ? '' : lead), about = tidy(topic);
    if (picked(about)) about = '';
    // "Flowchart survey -> design -> build": the steps are the topic.
    if (!body && (ARROW.test(about) || (/[,;]/.test(about) && !title))) [body, about] = [about, ''];
    title = [title, about].filter(Boolean).join(' ');
    if (!title && !body) return re(word('new|another|naya|nayaa|arko|नयाँ|अर्को')).test(text) ? { do: 'new', look, title, nodes: [] } : { do: 'look', look };
    if (look !== 'mind' && ARROW.test(body)) return { do: 'new', look, title, nodes: body.split(ARROW).map((t) => ({ text: tidy(t), kids: [] })).filter((n) => n.text) };
    return { do: 'new', look, title, nodes: nodes(look === 'mind' ? body : body.replace(re(`\\s+${word('then|pachi|pachhi|पछि')}\\s+`), ', ').replace(re(`\\s+${word('then|pachi|pachhi|पछि')}\\s+`), ', ').replace(re(`\\s+${word('then|pachi|pachhi|पछि')}\\s+`), ', ')) };
  }

  /* ---- a -> b -> c ---- */
  if (/->|=>|→|➔/.test(text)) {
    const chain = text.split(/\s*(?:->|=>|→|➔)\s*/).map(tidy).filter(Boolean);
    if (chain.length > 1) return { do: 'chain', names: chain };
  }

  /* ---- grouping ---- */
  if ((m = match(`(?:group|sort|organi[sz]e|arrange|cluster|split)(?:\\s+(?:these|this|them|it|all|the|everything|notes?|cards?|bubbles?|things?|items?|ideas?))*\\s+(?:by|on)\\s+(.+)`) ?? match(`(.+?)\\s+(?:anusar|अनुसार|le)\\s+(?:group|chhutyau|chutyau|milau|rakha|छुट्याऊ|छुट्याउ|मिलाऊ|राख)(?:\\s+(?:${DEU}))?`))) return { do: 'group', by: tidy(m[1]!) };
  if ((m = match(`(?:group|put|place|keep|move|frame)\\s+(.+?)\\s+(?:as|in|into|under|inside|together as)\\s+(.+)`))) return { do: 'gather', names: list(m[1]!), as: tidy(m[2]!.replace(re('^(?:a\\s+)?(?:frame|group|box)\\s+(?:called\\s+|named\\s+)?(?=\\S)'), '')) };

  /* ---- changing what is there ---- */
  if ((m = match(`(?:rename|call|change)\\s+(.+?)\\s+(?:to|as|into)\\s+(.+)`) ?? match(`(.+?)(?:\\s+lai|\\s*लाई)\\s+(.+?)\\s+(?:bhana|bhan|naam deu|भन|नाम देऊ)`)) && !COLOURS.some(([, c]) => re(`^(?:${c})$`).test(tidy(m![2]!)))) return { do: 'rename', name: picked(m[1]!) ? '' : tidy(m[1]!), to: tidy(m[2]!) };
  for (const [tint, words] of COLOURS) {
    if ((m = match(`(?:make|colou?r|paint|turn|mark|change)\\s+(.+?)\\s+(?:(?:to|in|as)\\s+)?(?:${words})`) ?? match(`(.+?)(?:\\s+lai|\\s*लाई)\\s+(?:${words})\\s*(?:rang\\s*(?:ma|le)?\\s*)?(?:${MAKE}|${DEU}|ranga|रङ्गाऊ)?`))) return { do: 'tint', names: list(m[1]!), tint };
  }
  if ((m = match(`(?:delete|remove|erase|drop|take (?:out|away|off))\\s+(.+)`) ?? match(`(.+?)(?:\\s+lai|\\s*लाई)?\\s+(?:hatau|hataau|hataideu|hataidinus|metau|metaideu|falideu|delete gara|remove gara|हटाऊ|हटाउ|हटाइदेऊ|मेटाऊ|मेटाउ|मेटाइदेऊ)`))) return { do: 'remove', names: list(m[1]!) };

  // "1200 ma 13% jod" is a sum.
  if (/\p{N}/u.test(text) && !/\p{L}/u.test(text.replace(SUM, ''))) return null;

  /* ---- joining ---- */
  if ((m = match(`(?:connect|join|link|attach|pipe)\\s+(.+)`) ?? match(`(.+?)\\s+(?:jod|joda|jodnu|jodideu|jodidinus|jodidinuhos|connect gara|link gara|जोड|जोडिदेऊ|जोड्नुहोस्)`))) {
    const rest = m[1]!, pair = re(`^(.+?)\\s+(?:to|with|into)\\s+(.+)$`).exec(rest) ?? re(`^(.+?)(?:\\s+lai|\\s*लाई)\\s+(.+?)(?:\\s+(?:sanga|sita|sang|ma)|\\s*(?:सँग|सित|मा))$`).exec(rest) ?? re(`^(.+?)(?:\\s+(?:sanga|sita)|\\s*(?:सँग|सित))\\s+(.+?)$`).exec(rest);
    return pair ? { do: 'join', names: list(pair[1]!), to: list(pair[2]!), means: 'with', sure: true } : { do: 'join', names: list(rest), to: [], means: 'with', sure: true };
  }

  /* ---- adding ---- */
  const KINDS: [Kind, string][] = [['card', 'notes?|cards?|नोट|कार्ड'], ['step', 'steps?|box(?:es)?|tasks?|चरण|काम'], ['choice', 'questions?|decisions?|choices?|प्रश्न'], ['frame', 'frames?|groups?|समूह'], ['bubble', 'bubbles?|ideas?|topics?|branch(?:es)?|concepts?']];
  if ((m = match(`(?:add|put|insert|write)\\s+(.+)`) ?? match(`(.+?)\\s+(?:thap|thapa|thapnu|thapideu|thapidinus|thapnuhos|hala|haldeu|haalnu|lekha|lekhideu|थप|थपिदेऊ|थप्नुहोस्|हाल|हालिदेऊ|लेख)`))) {
    let rest = m[1]!, kind: Kind | undefined, under: string | undefined;
    const below = re(`^(.+?)\\s+(?:under|below|to|inside|in|for|on)\\s+(?!do\\b)([^,]+)$`).exec(rest);
    const muni = re(`^([^,]+?)(?:\\s+(?:ma|muni|ko muni)|\\s*(?:को मुनि|मा|मुनि))\\s+(.+)$`).exec(rest);
    if (below) [rest, under] = [below[1]!, tidy(below[2]!)];
    else if (muni && !/^(?:add|put)/i.test(text)) [under, rest] = [tidy(muni[1]!), muni[2]!];
    for (const [k, words] of KINDS) {
      const named = re(`^(?:a\\s+|an\\s+|new\\s+|the\\s+)*(?:${words})(?:\\s+(?:called|named|saying|about)|\\s*[:：])?(?:\\s+(.+))?$`).exec(rest.trim());
      if (named) { kind = k; rest = named[1] ?? ''; break; }
    }
    // A note is one note, commas and all.
    const what = kind === 'card' ? (tidy(rest) ? [{ text: tidy(rest), kids: [] }] : []) : nodes(rest);
    return { do: 'add', nodes: what.length ? what : [{ text: '', kids: [] }], under, kind };
  }

  /* ---- a needs b ---- */
  for (const [words, means, back] of SAYINGS) {
    if ((m = re(`^(.+?)\\s+(?:${words})\\s+(.+)$`).exec(q))) return { do: 'join', names: list(m[1]!), to: list(m[2]!), means, back, sure: false };
  }
  for (const [pattern, means, back] of NEPALI) {
    if ((m = re(`^${pattern}$`).exec(q))) return { do: 'join', names: list(m[1]!), to: list(m[2]!), means, back, sure: false };
  }
  return null;
}

/** Sentences that mean a board even before one is open, for the box on the home page. */
export function mine(raw: string): number {
  if (re(word('scan|photo|pdf|bagh|chal|baghchal')).test(raw) && !/[:：]|->/.test(raw)) return 0;
  if (LOOKS.some(([, words]) => re(word(words)).test(raw))) return 0.9;
  if (re(word('whiteboard|white board|canvas|sticky notes?|brainstorm|idea board|badda board|ह्वाइटबोर्ड|क्यानभास')).test(raw)) return 0.8;
  // "Organize these notes", "connect these three concepts".
  if (re(`${word('connect|join|link|group|organi[sz]e|sort|arrange')}.*${word('ideas?|notes?|concepts?|bubbles?|cards?|topics?|bichar|विचार|नोट')}`).test(raw)) return 0.75;
  // "Survey -> design -> build", but not x -> 0.
  const chain = raw.split(/->|→/);
  return chain.length > 2 && chain.every((part) => /\p{L}{3}/u.test(part)) ? 0.75 : 0;
}
