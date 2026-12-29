import { useSignal } from '@preact/signals';
import { useEffect, useRef } from 'preact/hooks';
import type { Lang, Localized, ToolViewProps } from '@badda/core';
import { CopyIcon, DoneIcon, DownloadIcon, EditIcon, ShareIcon } from '@badda/ui';
import { KINDS, PERSON, compose, numbered, plain, type Field, type Filled, type Letter } from './letters';
import { DISTRICTS, districtIn, nepaliName } from './names';
import { POINTS, paint } from './paint';
import { asksForWord, dayFrom, readLetter } from './read';
import { WORD_TYPE, toWord } from './word';
import './letter.css';

const TEXT = {
  kind: { en: 'What is it for?', ne: 'केका लागि?' },
  language: { en: 'Language of the letter', ne: 'निवेदनको भाषा' },
  you: { en: 'About you', ne: 'तिम्रो विवरण' },
  about: { en: 'About the letter', ne: 'निवेदनको विवरण' },
  dots: { en: 'What you leave empty becomes dots, to fill in by hand.', ne: 'खाली छोडेको ठाउँमा थोप्ला बस्छन्, हातले भर्न मिल्छ।' },
  me: { en: 'Remember my details on this device', ne: 'मेरो विवरण यही डिभाइसमा सम्झ' },
  pdf: { en: 'Save as PDF', ne: 'PDF सेभ गर' },
  word: { en: 'Save as Word', ne: 'Word सेभ गर' },
  copy: { en: 'Copy the words', ne: 'कपी गर' },
  copied: { en: 'Copied', ne: 'कपी भयो' },
  share: { en: 'Share', ne: 'पठाऊ' },
  change: { en: 'Change the words', ne: 'शब्द मिलाऊ' },
  back: { en: "Badda's own words", ne: 'Badda कै शब्द' },
  paper: { en: 'The letter', ne: 'निवेदन' },
  bodyLabel: { en: 'Words of the letter', ne: 'निवेदनको बेहोरा' },
  own: { en: 'Some offices have their own form, or ask for other papers. Ask there first. Badda only writes the letter: he does not send it.', ne: 'कतिपय कार्यालयको आफ्नै फारम हुन्छ, वा अरू कागज माग्छन्। पहिला त्यहीँ सोध। Badda ले लेखिदिन्छ मात्र, पठाउँदैन।' },
  private: { en: 'What you write stays on this device.', ne: 'तिमीले लेखेको यही डिभाइसमा रहन्छ।' },
} satisfies Record<string, Localized>;
const LABELS: Record<Field, Localized> = {
  name: { en: 'Your name', ne: 'तिम्रो नाम' }, phone: { en: 'Phone', ne: 'फोन' }, palika: { en: 'Municipality', ne: 'नगर वा गाउँपालिका' }, ward: { en: 'Ward', ne: 'वडा नं.' }, district: { en: 'District', ne: 'जिल्ला' },
  office: { en: 'Name of the office, school or bank', ne: 'कार्यालय, विद्यालय वा बैंकको नाम' }, place: { en: 'Its place', ne: 'त्यसको ठाउँ' }, reason: { en: 'Because', ne: 'कारण' }, from: { en: 'Date', ne: 'मिति' }, days: { en: 'How many days', ne: 'कति दिन' },
  since: { en: 'Since when', ne: 'कहिलेदेखि' }, purpose: { en: 'What do you need it for', ne: 'के कामका लागि' }, other: { en: 'Name of the other person', ne: 'अर्को व्यक्तिको नाम' }, relation: { en: 'How you are related', ne: 'नाता' }, item: { en: 'What', ne: 'के' },
  old: { en: 'Old address, as in your papers', ne: 'साविक ठेगाना, कागजातमा जस्तो छ' },
  post: { en: 'Post', ne: 'पद' }, education: { en: 'Your education', ne: 'शैक्षिक योग्यता' }, experience: { en: 'Your experience', ne: 'अनुभव' }, year: { en: 'Year you finished', ne: 'पूरा गरेको साल' }, level: { en: 'Class or programme', ne: 'कक्षा वा तह' },
  subject: { en: 'Subject', ne: 'विषय' }, body: { en: 'What do you want to say', ne: 'के भन्नु छ' }, attached: { en: 'Papers to attach, one on each line', ne: 'संलग्न कागजात, एक लाइनमा एउटा' },
};
const ME = 'letter.me';

export function View({ slots, hear, made, ctx, lang, say }: ToolViewProps) {
  const { platform, engines } = ctx, asked = useRef(readLetter(String(slots.ask ?? ''), new Date())).current;
  const kindId = useSignal(asked.kind ?? ''), written = useSignal<Lang>(asked.lang ?? (/[a-z]/i.test(String(slots.ask ?? '')) && /\b(write|letter|application)\b/i.test(String(slots.ask)) && lang === 'en' && !/lekh|nibedan|ko\b/i.test(String(slots.ask)) ? 'en' : 'ne'));
  const kept = useRef(readKept(platform.settings.get(ME))).current, keepMe = useSignal(!!Object.keys(kept).length);
  const filled = useSignal<Filled>({ ...kept, ...asked.filled }), own = useSignal<string | null>(null), spelling = useSignal<Partial<Record<Field, string>>>({}), copied = useSignal(false), busy = useSignal(false);
  const paper = useRef<HTMLElement>(null), job = useRef(new AbortController());
  const kind = KINDS.find((k) => k.id === kindId.value), today = dayFrom(new Date());
  const letter: Letter | null = kind ? compose(kind, filled.value, written.value, written.value === 'ne' ? today.bs : today.ad) : null;
  if (letter && own.value !== null) letter.body = own.value.split(/\n+/).map((p) => p.trim()).filter(Boolean);

  function set(more: Filled) {
    filled.value = { ...filled.value, ...more };
    copied.value = false;
    remember();
  }
  function remember() {
    const me = Object.fromEntries(PERSON.flatMap((f) => (filled.value[f] ? [[f, filled.value[f]]] : [])));
    platform.settings.set(ME, keepMe.value ? JSON.stringify(me) : '');
  }
  function choose(id: string) {
    // Answers in the wrong language, or for another kind of letter, would read oddly.
    const had: Field[] = kind ? kind.fields.filter((f) => f !== 'office' && f !== 'place') : [];
    if (id !== kindId.value) filled.value = Object.fromEntries(Object.entries(filled.value).filter(([f]) => !had.includes(f as Field) && f !== 'attached')) as Filled;
    [kindId.value, own.value, copied.value] = [id, null, false];
    say('letter-ready');
  }
  function turn(to: Lang) {
    // Ready answers have a twin in the other language.
    const twins = Object.fromEntries(Object.entries(kind?.choices ?? {}).flatMap(([f, all]) => { const twin = all.find((c) => c[written.value] === filled.value[f as Field]); return twin ? [[f, twin[to]]] : []; }));
    [filled.value, written.value, own.value, spelling.value, copied.value] = [{ ...filled.value, ...twins, attached: undefined, district: districtIn(filled.value.district ?? '', to) ?? filled.value.district }, to, null, {}, false];
  }

  /** A Nepali letter needs Nepali names. Known names go in at once, with what was typed one press away. For the others Badda offers a spelling, and the person decides. */
  async function spell(field: Field) {
    const text = filled.value[field] ?? '', offer = (word?: string) => (spelling.value = { ...spelling.value, [field]: word });
    if (written.value !== 'ne' || !/[a-z]{2}/i.test(text)) return void offer();
    const known = nepaliName(text);
    if (known) { set({ [field]: known }); return void offer(text); }
    try {
      const { value } = await engines.run('translit', { text }, job.current.signal);
      if (filled.value[field] === text) offer(value.map((p) => (typeof p === 'string' ? p : nepaliName(p.typed) ?? p.choices[0]!)).join(''));
    } catch { /* The letter works in English letters too. */ }
  }
  /** The offer moves the page a little. It waits until the press that left the field is over, or that press would miss. */
  const later = (field: Field) => void setTimeout(() => { if (!job.current.signal.aborted) void spell(field); }, 300);
  const spellAll = (said: Filled) => { for (const f of Object.keys(said) as Field[]) void spell(f); };

  async function pdf(): Promise<File | null> {
    if (!letter || busy.value) return null;
    busy.value = true;
    const { signal } = job.current;
    try {
      const font = getComputedStyle(paper.current!).fontFamily;
      // The letters must be there before they are drawn.
      await Promise.all([400, 600].map((w) => document.fonts.load(`${w} 36px ${font}`, `${letter.subject}${letter.body.join('')}`)));
      const photos = [];
      for (const page of paint(letter, written.value, font)) {
        const image = page.getContext('2d')!.getImageData(0, 0, page.width, page.height), { value } = await engines.run('image-codec', { image, format: 'image/jpeg', quality: 82 }, signal);
        photos.push({ bytes: new Uint8Array(await value.arrayBuffer()), page: POINTS });
      }
      const { value } = await engines.run('pdf-edit', { op: 'photos', photos }, signal);
      if (signal.aborted) return null;
      const file = new File([value as BlobPart], `nibedan-${kindId.value}.pdf`, { type: 'application/pdf' });
      made?.([file]);
      say('letter-pdf');
      return file;
    } catch (error) {
      if (!signal.aborted) { console.error(error); say('engine-failed'); }
      return null;
    } finally {
      busy.value = false;
    }
  }

  function word() {
    if (!letter) return;
    const file = new File([toWord(letter, written.value)], `nibedan-${kindId.value}.docx`, { type: WORD_TYPE });
    made?.([file]);
    say('letter-word');
    return file;
  }

  /** "5 din ko banau", "mero naam Ram Thapa ho", "english ma". */
  const listen = async (raw: string): Promise<boolean> => {
    if (asksForWord(raw) && kind) return !!word();
    if (/pdf|पीडीएफ|save|print|सेभ/i.test(raw) && kind) return !!(await pdf());
    const more = readLetter(raw, new Date()), about = /nibedan|निवेदन|letter|application/i.test(raw);
    if (more.lang && more.lang !== written.value && (!more.kind || about)) turn(more.lang);
    // "Aaja kati gate ho?" names a day too, but asks about the calendar.
    else if (!about && /pachh?i|agh?adi|aghi|after|\bago\b|kati|kun|gate|पछि|अघि|कति|कुन|गते/i.test(raw)) return false;
    else if (Object.keys(more.filled).join() === 'from' && !/dekhi|from|देखि/i.test(raw)) return false;
    else if (!Object.keys(more.filled).length && !(more.kind && (about || !kind))) return false;
    if (more.kind && more.kind !== kindId.value && (about || !kind)) choose(more.kind);
    set(more.filled);
    spellAll(more.filled);
    say('letter-ready');
    return true;
  };
  const latest = useRef(listen);
  latest.current = listen;
  useEffect(() => {
    hear?.((raw) => latest.current(raw));
    say(kind ? 'letter-ready' : 'letter-which');
    spellAll(asked.filled);
    return () => { hear?.(null); job.current.abort(); };
  }, []);

  const input = (f: Field) => {
    const value = filled.value[f] ?? '', choices = kind?.choices?.[f], long = f === 'body' || f === 'attached', hint = f === 'from' ? (written.value === 'ne' ? today.bs : today.ad) : undefined;
    return (
      <div key={f} class={`field${long || choices ? ' wide' : ''}`}>
        <label class="field"><span>{LABELS[f][lang]}</span>
          {long ? <textarea rows={3} value={f === 'attached' ? value || (filled.value.attached ?? kind?.attached?.[written.value] ?? '') : value} onInput={(e) => set({ [f]: e.currentTarget.value })} onBlur={() => later(f)} />
            : <input type="text" inputMode={f === 'phone' || f === 'days' || f === 'ward' ? 'numeric' : 'text'} autocomplete="off" list={f === 'district' ? 'letter-districts' : undefined} value={value} placeholder={hint} onInput={(e) => set({ [f]: e.currentTarget.value })} onBlur={() => later(f)} />}
        </label>
        {spelling.value[f] && <button type="button" class="spell" lang="ne" onClick={() => { set({ [f]: spelling.value[f]! }); spelling.value = { ...spelling.value, [f]: undefined }; }}>{spelling.value[f]}?</button>}
        {choices && <div class="answers">{choices.map((c) => <button key={c.en} type="button" aria-pressed={value === c[written.value]} onClick={() => { set({ [f]: c[written.value] }); spelling.value = { ...spelling.value, [f]: undefined }; }}>{c[written.value]}</button>)}</div>}
      </div>
    );
  };

  if (!kind || !letter) return <div class="answers" role="group" aria-label={TEXT.kind[lang]}>{KINDS.map((k) => <button key={k.id} type="button" onClick={() => choose(k.id)}>{k.label[lang]}</button>)}</div>;
  return (
    <>
      <article ref={paper} class="paper" lang={written.value} aria-label={TEXT.paper[lang]}>
        <p class="date">{letter.date}</p>
        <div class="to">{letter.to.map((l, i) => <p key={i}>{l}</p>)}</div>
        <p class="subject">{letter.subject}</p>
        <p>{letter.greeting}</p>
        {own.value === null ? <div class="body">{letter.body.map((p, i) => <p key={i}>{p}</p>)}</div> : <textarea rows={9} aria-label={TEXT.bodyLabel[lang]} value={own.value} onInput={(e) => (own.value = e.currentTarget.value)} />}
        <div class="sign">{letter.sign.map((l, i) => <p key={i}>{l}</p>)}</div>
        {letter.attached.length > 0 && <div class="attached"><p>{written.value === 'ne' ? 'संलग्न कागजात:' : 'Attached:'}</p>{letter.attached.map((a, i) => <div key={i}>{numbered(i, written.value)}. {a}</div>)}</div>}
      </article>
      <div class="actions">
        <button class="main" disabled={busy.value} onClick={() => void pdf().then((file) => file && platform.files.save(file))}><DownloadIcon />{TEXT.pdf[lang]}</button>
        <button onClick={() => { const file = word(); if (file) void platform.files.save(file); }}><DownloadIcon />{TEXT.word[lang]}</button>
        <button onClick={() => void platform.copy(plain(letter, written.value)).then(() => (copied.value = true), () => say('copy-failed'))}>{copied.value ? <DoneIcon /> : <CopyIcon />}{TEXT[copied.value ? 'copied' : 'copy'][lang]}</button>
        {platform.share && <button disabled={busy.value} onClick={() => void pdf().then((file) => file && platform.share!([file]))}><ShareIcon />{TEXT.share[lang]}</button>}
        <button onClick={() => (own.value = own.value === null ? letter.body.join('\n\n') : null)}><EditIcon />{TEXT[own.value === null ? 'change' : 'back'][lang]}</button>
      </div>
      <p class="note">{TEXT.own[lang]}</p>
      <div class="fields">
        <label class="field"><span>{TEXT.kind[lang]}</span><select value={kind.id} onChange={(e) => choose(e.currentTarget.value)}>{KINDS.map((k) => <option key={k.id} value={k.id}>{k.label[lang]}</option>)}</select></label>
        <label class="field"><span>{TEXT.language[lang]}</span><select value={written.value} onChange={(e) => turn(e.currentTarget.value as Lang)}><option value="ne">नेपाली</option><option value="en">English</option></select></label>
      </div>
      <p class="note">{TEXT.dots[lang]}</p>
      {own.value === null && kind.fields.length > 0 && <><h2>{TEXT.about[lang]}</h2><div class="fields">{kind.fields.map(input)}</div></>}
      <h2>{TEXT.you[lang]}</h2>
      <div class="fields">{PERSON.map(input)}{kind.attached && input('attached')}</div>
      <datalist id="letter-districts">{DISTRICTS.map((d) => <option key={d.en} value={d[written.value]}>{d.en}</option>)}</datalist>
      <label class="keep-me"><input type="checkbox" checked={keepMe.value} onChange={(e) => { keepMe.value = e.currentTarget.checked; remember(); }} />{TEXT.me[lang]}</label>
      <p class="note">{TEXT.private[lang]}</p>
    </>
  );
}

function readKept(text?: string): Filled {
  try {
    const kept = JSON.parse(text || '{}') as Filled;
    return Object.fromEntries(PERSON.flatMap((f) => (typeof kept[f] === 'string' ? [[f, kept[f]]] : [])));
  } catch {
    return {};
  }
}
