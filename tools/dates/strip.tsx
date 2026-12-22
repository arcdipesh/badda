import { useSignal } from '@preact/signals';
import { useEffect } from 'preact/hooks';
import { adToBs, type Lang, type Localized } from '@badda/core';
import { HOLIDAYS, ONLY } from './holidays';
import { BS_NAMES, DAYS } from './months';
import { tithiText } from './tithi';

const ZONE = 'Asia/Kathmandu';
const inNepal = new Intl.DateTimeFormat('en-US', { timeZone: ZONE, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' });
/** Reads a moment as a clock on a wall in Nepal shows it. */
export function nepalTime(at: Date) {
  const part = Object.fromEntries(inNepal.formatToParts(at).map((p) => [p.type, Number(p.value)])) as Record<'year' | 'month' | 'day' | 'hour' | 'minute' | 'second', number>;
  return { ad: { year: part.year, month: part.month, day: part.day }, hour: part.hour, minute: part.minute, second: part.second };
}
const digits = (text: string, lang: Lang) => (lang === 'ne' ? text.replace(/\d/g, (d) => String.fromCharCode(0x0966 + Number(d))) : text);
const PARTS: [until: number, name: Localized][] = [
  [4, { en: 'AM', ne: 'राति' }], [12, { en: 'AM', ne: 'बिहान' }], [17, { en: 'PM', ne: 'दिउँसो' }], [20, { en: 'PM', ne: 'साँझ' }], [24, { en: 'PM', ne: 'राति' }],
];
const NEPAL: Localized = { en: 'Nepal time', ne: 'नेपाली समय' };

/** Today in Nepal, with a clock that ticks while the page can be seen. */
export function Strip({ lang }: { lang: Lang }) {
  const now = useSignal(new Date());
  useEffect(() => {
    let timer = 0;
    // One wait at a time, up to the next whole second, so it never drifts and stops when nobody looks.
    const tick = () => {
      now.value = new Date();
      clearTimeout(timer);
      if (!document.hidden) timer = window.setTimeout(tick, 1000 - (Date.now() % 1000) + 5);
    };
    tick();
    document.addEventListener('visibilitychange', tick);
    return () => { clearTimeout(timer); document.removeEventListener('visibilitychange', tick); };
  }, []);

  const { ad, hour, minute, second } = nepalTime(now.value), bs = adToBs(ad), pad = (n: number) => String(n).padStart(2, '0');
  if (!bs) return null;
  const day = DAYS[new Date(Date.UTC(ad.year, ad.month - 1, ad.day)).getUTCDay()]!, month = BS_NAMES[bs.month - 1]![lang];
  const off = HOLIDAYS[bs.year]?.find((h) => h.bs[0] === bs.month && h.bs[1] === bs.day);
  const away = now.value.getTimezoneOffset() !== -345, part = PARTS.find(([until]) => hour < until)![1][lang];
  const time = digits(`${hour % 12 || 12}:${pad(minute)}`, lang);
  return (
    <>
      <span class="day">
        <b>{lang === 'ne' ? `${digits(`${bs.day}`, lang)} ${month} ${digits(`${bs.year}`, lang)}` : `${bs.day} ${month} ${bs.year}`}</b>
        <span>{day[lang]}, {off ? <strong>{off.name[lang]}{off.only && ` (${ONLY[off.only][lang]})`}</strong> : tithiText(ad, lang)}</span>
      </span>
      <time class="clock" dateTime={now.value.toISOString()}>
        <b>{time}<small>:{digits(pad(second), lang)}</small></b>
        <span>{part}{away && `, ${NEPAL[lang]}`}</span>
      </time>
    </>
  );
}
