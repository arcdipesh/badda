import { useSignal } from '@preact/signals';
import { useEffect } from 'preact/hooks';
import type { Localized, ToolViewProps } from '@badda/core';
import { OpenPageIcon } from '@badda/ui';
import { asksAddress, checkAddress, topic } from './read';
import { SERVICES, STALE, age, type Link, type Service } from './services';
import './services.css';

const TEXT = {
  all: { en: 'All services', ne: 'सबै सेवा' },
  other: { en: 'Other services', ne: 'अरू सेवा' },
  province: { en: 'Choose your province', ne: 'आफ्नो प्रदेश छान' },
  need: { en: 'Take with you', ne: 'लैजाने कागज' },
  ask: { en: 'Badda has found no list of papers on a government page. Ask the office before you go.', ne: 'सरकारी पृष्ठमा कागजातको सूची भेटिएन। जानुअघि कार्यालयमै सोध।' },
  from: { en: 'From', ne: 'स्रोत' },
  checked: { en: 'compared on', ne: 'मिलाएको मिति' },
  news: { en: 'This comes from the news, not from a government page Badda could read.', ne: 'यो समाचारबाट लिइएको हो, सरकारी पृष्ठबाट मिलाउन पाइएको छैन।' },
  old: { en: 'This was last compared a long time ago and may have changed. Ask the office first.', ne: 'यो मिलाएको धेरै भयो, फेरिएको हुन सक्छ। पहिला कार्यालयमा सोध।' },
  mine: { en: 'Badda is not the government. He only shows the way: you apply on the official site or at the office. Offices, papers and fees change.', ne: 'Badda सरकार होइन, बाटो मात्र देखाउँछ। निवेदन आधिकारिक साइट वा कार्यालयमै दिइन्छ। कार्यालय, कागज र दस्तुर फेरिन सक्छन्।' },
  yes: { en: 'The name ends in .gov.np. Only government offices in Nepal get such names.', ne: 'नाम .gov.np मा टुङ्गिन्छ। यस्तो नाम नेपालका सरकारी कार्यालयले मात्र पाउँछन्।' },
  no: { en: 'The name does not end in .gov.np, so it is not a government address. That does not make it bad, but do not give it your papers, passwords or money for a government service.', ne: 'नाम .gov.np मा टुङ्गिँदैन, त्यसैले यो सरकारी ठेगाना होइन। खराब नै हो भन्ने छैन, तर सरकारी कामका लागि यहाँ कागज, पासवर्ड वा पैसा नदेऊ।' },
  end: { en: 'Always look at the end of the name, just before the first slash.', ne: 'सधैँ नामको अन्त्य हेर, पहिलो / भन्दा ठीक अगाडि।' },
} satisfies Record<string, Localized>;

const host = (url: string) => new URL(url).hostname;
export function View({ slots, ask, lang, say }: ToolViewProps) {
  const asked = String(slots.ask ?? ''), link = asksAddress(asked) ? checkAddress(asked) : null, id = useSignal(link ? '' : topic(asked) ?? ''), service = SERVICES.find((s) => s.id === id.value), t = (text: Localized) => text[lang];
  const choose = (next: string) => { id.value = next; say('service-found', { name: SERVICES.find((s) => s.id === next)!.label[lang] }); scrollTo(0, 0); };
  useEffect(() => {
    if (link) say(link.official ? 'service-official' : 'service-not-official', { name: link.host });
    else if (service) say('service-found', { name: service.label[lang] });
    else say('service-which');
  }, []);
  return (
    <>
      {link && !service && (
        <section class="service"><h2>{link.host}</h2><p class={link.official ? undefined : 'careful'}>{t(link.official ? TEXT.yes : TEXT.no)}</p><p class="quiet">{t(TEXT.end)}</p></section>
      )}
      {service && <Card s={service} t={t} ask={ask} />}
      <h2>{t(service || link ? TEXT.other : TEXT.all)}</h2>
      <div class="chips">{SERVICES.filter((s) => s !== service).map((s) => <button key={s.id} type="button" onClick={() => choose(s.id)}>{t(s.label)}</button>)}</div>
      <p class="note">{t(TEXT.mine)}</p>
    </>
  );
}

function Go({ links, t }: { links: Link[]; t: (text: Localized) => string }) {
  return <div class={links.length > 3 ? 'go many' : 'go'}>{links.map((l) => <a key={l.url} href={l.url} target="_blank" rel="noopener noreferrer"><b>{t(l.label)}</b><small>{host(l.url)}</small><OpenPageIcon size={20} aria-hidden="true" /></a>)}</div>;
}
function Card({ s, t, ask }: { s: Service; t: (text: Localized) => string; ask?: (raw: string) => void }) {
  return (
    <article class="service" aria-label={t(s.label)}>
      <h2>{t(s.label)}</h2>
      <p class="office">{t(s.office)}</p>
      {age(s, new Date()) > STALE && <p class="careful">{t(TEXT.old)}</p>}
      <p>{t(s.how)}</p>
      {s.provinces && <><h3>{t(TEXT.province)}</h3><Go links={s.provinces} t={t} /></>}
      {s.links.length > 0 && <Go links={s.links} t={t} />}
      {s.need ? <><h3>{t(TEXT.need)}</h3><ul>{s.need.map((n) => <li key={n.en}>{t(n)}</li>)}</ul></> : <p class="quiet">{t(TEXT.ask)}</p>}
      {s.note && <p class={s.id === 'police' ? 'careful' : undefined}>{t(s.note)}</p>}
      {ask && s.next && <div class="actions">{s.next.map((n) => <button key={n.say} type="button" onClick={() => ask(n.say)}>{t(n.label)}</button>)}</div>}
      <p class="from">{t(TEXT.from)}: <a href={s.source.url} target="_blank" rel="noopener noreferrer">{t(s.source.name)}</a>, {t(TEXT.checked)} {s.checked}.{!s.source.official && ` ${t(TEXT.news)}`}</p>
    </article>
  );
}
