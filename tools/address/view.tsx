import { useComputed, useSignal } from '@preact/signals';
import { useEffect, useRef } from 'preact/hooks';
import type { Lang, Localized, ToolViewProps } from '@badda/core';
import { CopyIcon, DoneIcon, LetterIcon } from '@badda/ui';
import { PALIKAS, address, digits, districtNow, findNow, findOld, insideNow, oldDistrict, oldName, palikaName, provinceNow, spans, type Found, type Now, type Old } from './places';
import { claimAddress, readAddress } from './read';
import './address.css';

const TEXT = {
  place: { en: 'Old VDC or municipality', ne: 'साविक गाविस वा नगरपालिका' },
  ward: { en: 'Old ward', ne: 'साविक वडा' },
  hint: { en: 'for example Imadol, Lalitpur', ne: 'जस्तै इमाडोल, ललितपुर' },
  which: { en: 'Which one?', ne: 'कुन चाहिँ?' },
  close: { en: 'Did you mean one of these?', ne: 'यीमध्ये कुनै हो?' },
  none: { en: 'Badda knows no old place with this name. Try another spelling, or add the district.', ne: 'यो नामको साविक ठाउँ भेटिएन। अर्को हिज्जे लेख, वा जिल्ला पनि थप।' },
  pick: { en: 'Which ward was it?', ne: 'कुन वडा थियो?' },
  every: { en: 'All its wards', ne: 'सबै वडा' },
  was: { en: 'Old address', ne: 'साविक ठेगाना' },
  now: { en: 'Address today', ne: 'हालको ठेगाना' },
  oneOf: { en: 'One of these', ne: 'यीमध्ये एउटा' },
  copy: { en: 'Copy', ne: 'कपी गर' },
  other: { en: 'Copy in Nepali', ne: 'अंग्रेजीमा कपी गर' },
  copied: { en: 'Copied', ne: 'कपी भयो' },
  letter: { en: 'Nibedan to the ward', ne: 'वडालाई निवेदन' },
  noWard: { en: 'The municipality is right, but its wards were numbered again after this list was made. Ask the ward office for the number.', ne: 'पालिका यही हो, तर यो सूची बनेपछि वडा नम्बर फेरिएका छन्। वडा नम्बर वडा कार्यालयमै सोध।' },
  split: { en: 'This ward was divided, or the lists differ. Ask the ward office which one is yours.', ne: 'यो वडा टुक्रिएको छ, वा सूचीहरू मिल्दैनन्। तिम्रो कुन हो, वडा कार्यालयमा सोध।' },
  single: { en: 'Only one list has this place, so Badda could not compare it with another.', ne: 'यो ठाउँ एउटै सूचीमा मात्र भेटियो, अर्कोसँग मिलाउन पाइएको छैन।' },
  beside: { en: 'Old places in this ward', ne: 'यो वडाका साविक ठाउँ' },
  inside: { en: 'Old places in this municipality', ne: 'यो पालिकाका साविक ठाउँ' },
  anyWard: { en: 'All wards', ne: 'सबै वडा' },
  oldWards: { en: 'old wards', ne: 'साविक वडा' },
  source: { en: 'Badda compares three lists: two by the World Bank in Nepal, and one that follows the gazette of 2073 Falgun. Names of today follow the 2079 local election and later changes. This is not a certificate: for papers, the ward office decides.', ne: 'Badda ले तीनवटा सूची मिलाएर हेर्छ: दुईवटा विश्व बैंक नेपालका, एउटा २०७३ फागुनको राजपत्रअनुसारको। हालका नाम २०७९ को स्थानीय चुनाव र त्यसपछिका फेरबदलअनुसार छन्। यो प्रमाणपत्र होइन: कागजातका लागि वडा कार्यालयको कुरा नै अन्तिम हो।' },
} satisfies Record<string, Localized>;
const ERA = { before: { en: 'until 2071', ne: '२०७१ सम्म' }, after: { en: '2071 to 2073', ne: '२०७१ देखि २०७३' } } satisfies Record<string, Localized>;
const WARD_ONLY = /^\s*(?:ward|wada|वडा)?\s*(?:no|nam|number|नं|नम्बर)?\.?\s*([\d०-९]{1,2})\s*(?:ho|हो)?\s*[।.]?\s*$/iu;
/** The ward number stays on the line of its municipality. Only for the screen: a copied address has nothing hidden in it. */
const whole = (text: string) => text.replace(/-(?=[\d०-९])/g, '-\u2060');
const capital = (words: string[]) => words.map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
const key = (now?: Now[]) => (now ?? []).map((n) => `${n.palika}.${n.ward}`).join();
/** "It had 9 wards": what a ward became, or nothing if there never was one. */
const became = (o: Old, ward?: number): Now[] | undefined => (ward ? o.wards.get(ward) : new Set([...o.wards.values()].map(key)).size === 1 ? [...o.wards.values()][0] : undefined);

export function View({ slots, hear, ask, ctx, lang, say }: ToolViewProps) {
  const start = useRef(readAddress(String(slots.ask ?? ''))).current, t = (text: Localized) => text[lang];
  const place = useSignal(capital(start.words)), ward = useSignal<number | undefined>(start.ward), town = useSignal(start.town), chosen = useSignal<number | null>(null);
  /** Looking back from today's ward. */
  const back = useSignal<{ palika: number; ward?: number } | null>(null), backs = useSignal<number[]>([]), copied = useSignal('');
  const found = useComputed<Found<Old>>(() => { const { words } = readAddress(place.value); return words.length ? findOld(words, town.value) : { hits: [], close: false }; });
  const old = useComputed<Old | null>(() => {
    const { hits, close } = found.value, picked = hits.find((o) => o.id === chosen.value);
    if (picked) return picked;
    if (close || !hits.length) return null;
    // Two lists may know a place under one name. If both lead to the same ward, there is nothing to choose.
    return hits.every((o) => o.district === hits[0]!.district && became(o, ward.value) && key(became(o, ward.value)) === key(became(hits[0]!, ward.value))) ? hits[0]! : null;
  });

  /** What Badda says about what is on the screen now. */
  function tell() {
    const o = old.value, now = o && became(o, ward.value);
    if (back.value) say('address-back', { name: `${palikaName(back.value.palika, lang)}${back.value.ward ? `-\u2060${digits(back.value.ward, lang)}` : ''}` });
    else if (backs.value.length) say('address-which');
    else if (!place.value.trim()) say('address-start');
    else if (now?.length === 1 && now[0]!.ward) say('address-found', { name: whole(address(now[0]!, lang)) });
    else if (now) say('address-unsure', { name: palikaName(now[0]!.palika, lang) });
    else if (o) say(ward.value ? 'address-no-ward' : 'address-ward', { name: oldName(o, lang), wards: digits(Math.max(...o.wards.keys()), lang) });
    else say(!found.value.hits.length ? 'address-none' : found.value.close ? 'address-close' : 'address-which');
  }
  function take(raw: string) {
    const a = readAddress(raw);
    [chosen.value, back.value, backs.value, copied.value] = [null, null, [], ''];
    if (a.back) {
      const { hits, close } = findNow(a.words);
      if (hits.length === 1 && !close) back.value = { palika: hits[0]!, ...(a.ward && a.ward <= PALIKAS[hits[0]!]!.wards ? { ward: a.ward } : {}) };
      else backs.value = hits;
      if (!hits.length) return void say('address-none');
    } else [place.value, ward.value, town.value] = [capital(a.words), a.ward, a.town];
    tell();
  }
  const listen = (raw: string) => {
    const only = WARD_ONLY.exec(raw)?.[1];
    if (only && (found.value.hits.length || back.value)) {
      const n = Number(only.replace(/[०-९]/g, (d) => String(d.charCodeAt(0) - 0x0966)));
      if (back.value) back.value = { ...back.value, ...(n <= PALIKAS[back.value.palika]!.wards ? { ward: n } : {}) }; else ward.value = n;
      tell();
      return true;
    }
    const a = readAddress(raw);
    // A bare name is about an address while this page is open, if it is a place Badda knows for certain.
    const name = a.words.length > 0 && a.words.length <= 4 && raw.trim().split(/\s+/).length <= 5 && (() => { const f = findOld(a.words, a.town); return f.hits.length > 0 && !f.close; })();
    if (!claimAddress(raw) && !name) return false;
    take(raw);
    return true;
  };
  const latest = useRef(listen);
  latest.current = listen;
  useEffect(() => { hear?.((raw) => latest.current(raw)); take(String(slots.ask ?? '')); return () => hear?.(null); }, []);

  const choose = (o: Old) => { chosen.value = o.id; copied.value = ''; tell(); };
  const look = (palika: number, w?: number) => { back.value = { palika, ...(w ? { ward: w } : {}) }; backs.value = []; tell(); scrollTo(0, 0); };
  const copy = (text: string) => void ctx.platform.copy(text).then(() => (copied.value = text), () => say('copy-failed'));
  /** Two places may share a name and a district: then the years tell them apart. */
  const label = (o: Old, all: Old[]) => `${oldName(o, lang)}, ${oldDistrict(o, lang)}${all.some((x) => x !== o && x.district === o.district && x.kind === o.kind && x.names[0]!.toLowerCase() === o.names[0]!.toLowerCase()) && o.before !== o.after ? ` (${t(ERA[o.before ? 'before' : 'after'])})` : ''}`;

  if (back.value || backs.value.length) return (
    <>
      {backs.value.length > 0 && <><h2>{t(TEXT.which)}</h2><div class="chips">{backs.value.map((i) => <button key={i} type="button" onClick={() => look(i)}>{`${palikaName(i, lang)}, ${districtNow(i, lang)}`}</button>)}</div></>}
      {back.value && <Back {...back.value} lang={lang} t={t} look={look} />}
      <p class="note">{t(TEXT.source)}</p>
    </>
  );
  const o = old.value, now = o && became(o, ward.value);
  return (
    <>
      <form class="fields place" onSubmit={(e) => { e.preventDefault(); tell(); }}>
        <label class="field"><span>{t(TEXT.place)}</span><input value={place.value} placeholder={t(TEXT.hint)} autoComplete="off" onInput={(e) => { [place.value, chosen.value, town.value, copied.value] = [e.currentTarget.value, null, false, '']; }} /></label>
        <label class="field"><span>{t(TEXT.ward)}</span><input inputMode="numeric" value={ward.value ?? ''} autoComplete="off" onInput={(e) => { ward.value = readAddress(e.currentTarget.value).ward; copied.value = ''; }} /></label>
      </form>
      {!o && found.value.hits.length > 0 && <><h2>{t(found.value.close ? TEXT.close : TEXT.which)}</h2><div class="chips">{found.value.hits.map((x) => <button key={x.id} type="button" onClick={() => choose(x)}>{label(x, found.value.hits)}</button>)}</div></>}
      {!o && !found.value.hits.length && place.value.trim().length > 2 && <p class="problem">{t(TEXT.none)}</p>}
      {o && now && <Result o={o} ward={ward.value} now={now} lang={lang} t={t} copied={copied.value} copy={copy} look={look} ask={ask} />}
      {o && !now && (
        <section class="address">
          <h2>{label(o, found.value.hits)}</h2>
          <p>{t(TEXT.pick)}</p>
          <div class="chips wards">{[...o.wards.keys()].map((w) => <button key={w} type="button" aria-label={`${t(TEXT.ward)} ${digits(w, lang)}`} onClick={() => { ward.value = w; tell(); }}>{digits(w, lang)}</button>)}</div>
        </section>
      )}
      {o && !(now && !ward.value) && <details class="all"><summary>{t(TEXT.every)}</summary><Whole o={o} lang={lang} t={t} /></details>}
      <p class="note">{t(TEXT.source)}</p>
    </>
  );
}

interface Shared { lang: Lang; t: (text: Localized) => string }
function Result({ o, ward, now, lang, t, copied, copy, look, ask }: Shared & { o: Old; ward?: number; now: Now[]; copied: string; copy: (text: string) => void; look: (palika: number, ward?: number) => void; ask?: (raw: string) => void }) {
  const one = now.length === 1 ? now[0]! : null, other: Lang = lang === 'en' ? 'ne' : 'en', w = ward ? ` ${lang === 'ne' ? 'वडा नं.' : 'ward'} ${digits(ward, lang)}` : '';
  const letter = () => ask!(`ठेगाना प्रमाणितको निवेदन: साविक ${oldName(o, 'ne')}${ward ? ` वडा नं. ${ward}` : ''}, ${oldDistrict(o, 'ne')} हाल ${palikaName(one!.palika, 'ne')}, वडा नं. ${one!.ward}, ${districtNow(one!.palika, 'ne')}`);
  return (
    <article class="address" aria-label={t(TEXT.now)}>
      <p class="was"><small>{t(TEXT.was)}</small>{`${oldName(o, lang)}${w}, ${oldDistrict(o, lang)}`}</p>
      <small>{t(one ? TEXT.now : TEXT.oneOf)}</small>
      {now.map((n) => { const { was, wasNe } = PALIKAS[n.palika]!, before = lang === 'ne' ? wasNe : was; return (
        <div key={key([n])} class="today">
          <h2>{whole(address(n, lang))}</h2>
          <p>{whole(address(n, other))}</p>
          <p class="quiet">{provinceNow(n.palika, lang)}{before && `. ${lang === 'ne' ? `पहिला यसको नाम ${before} थियो।` : `It used to be called ${before}.`}`}</p>
        </div>
      ); })}
      {!one && <p class="careful">{t(TEXT.split)}</p>}
      {one && !one.ward && <p class="careful">{t(TEXT.noWard)}</p>}
      {o.before && !o.after && <p class="quiet">{t(TEXT.single)}</p>}
      <div class="actions">
        {one && <button type="button" class="main" onClick={() => copy(address(one, lang))}>{copied === address(one, lang) ? <DoneIcon /> : <CopyIcon />}{t(copied === address(one, lang) ? TEXT.copied : TEXT.copy)}</button>}
        {one && <button type="button" onClick={() => copy(address(one, other))}>{copied === address(one, other) ? <DoneIcon /> : <CopyIcon />}{t(copied === address(one, other) ? TEXT.copied : TEXT.other)}</button>}
        {one && one.ward > 0 && ask && <button type="button" onClick={letter}><LetterIcon />{t(TEXT.letter)}</button>}
        {one && <button type="button" onClick={() => look(one.palika, one.ward || undefined)}>{t(one.ward ? TEXT.beside : TEXT.inside)}</button>}
      </div>
    </article>
  );
}
/** Every ward of an old place, those with the same answer together. */
function Whole({ o, lang, t }: Shared & { o: Old }) {
  const rows = new Map<string, { now: Now[]; wards: number[] }>();
  for (const [w, now] of o.wards) rows.set(key(now), { now, wards: [...(rows.get(key(now))?.wards ?? []), w] });
  return <dl>{[...rows.values()].map(({ now, wards }) => <div key={key(now)}><dt>{t(TEXT.ward)} {spans(wards, lang)}</dt><dd>{now.map((n) => whole(address(n, lang))).join(lang === 'ne' ? ' वा ' : ' or ')}</dd></div>)}</dl>;
}
function Back({ palika, ward, lang, t, look }: Shared & { palika: number; ward?: number; look: (palika: number, ward?: number) => void }) {
  const wards = Array.from({ length: PALIKAS[palika]!.wards }, (_, i) => i + 1), rows = insideNow(palika, ward), sure = rows.some((r) => [...r.old.wards.values()].some((now) => now.some((n) => n.palika === palika && n.ward)));
  return (
    <section class="address">
      <h2>{whole(address({ palika, ward: ward ?? 0 }, lang))}</h2>
      {sure ? <div class="chips wards"><button type="button" aria-pressed={!ward} onClick={() => look(palika)}>{t(TEXT.anyWard)}</button>{wards.map((w) => <button key={w} type="button" aria-pressed={w === ward} aria-label={`${lang === 'ne' ? 'वडा' : 'Ward'} ${digits(w, lang)}`} onClick={() => look(palika, w)}>{digits(w, lang)}</button>)}</div> : <p class="careful">{t(TEXT.noWard)}</p>}
      <h3>{t(ward ? TEXT.beside : TEXT.inside)}</h3>
      <dl>{(sure ? rows : insideNow(palika)).map(({ old, wards: were }) => <div key={old.id}><dt>{oldName(old, lang)}{old.before !== old.after && <small> {t(ERA[old.before ? 'before' : 'after'])}</small>}</dt><dd>{t(TEXT.oldWards)} {spans(were, lang)}</dd></div>)}</dl>
    </section>
  );
}
