import { useComputed, useSignal } from '@preact/signals';
import {
  BS_LAST_YEAR, adToBs, bsMonthLength, bsToAd, weekday,
  type CalendarDate, type Lang, type Localized, type ToolViewProps,
} from '@badda/core';
import { DatesIcon } from '@badda/ui';
import { between } from './read';
import { MonthCalendar } from './calendar';
import { tithiText } from './tithi';
import { AD_NAMES, BS_NAMES, DAYS } from './months';

type Calendar = 'bs' | 'ad';
const NAMES = { bs: BS_NAMES, ad: AD_NAMES };
const TEXT = {
  from: { en: 'Calendar', ne: 'पात्रो' },
  bs: { en: 'Bikram Sambat (BS)', ne: 'विक्रम संवत् (वि.सं.)' },
  ad: { en: 'Gregorian (AD)', ne: 'ईस्वी सन् (AD)' },
  year: { en: 'Year', ne: 'साल' },
  month: { en: 'Month', ne: 'महिना' },
  day: { en: 'Day', ne: 'गते' },
  since: { en: 'From then to today', ne: 'त्यसदेखि आजसम्म' },
  born: { en: 'Choose the day of birth below.', ne: 'तल जन्मेको दिन छान।' },
  today: { en: 'Show today', ne: 'आजको मिति' },
  bad: { en: 'That date does not exist. Badda knows 2000 to 2089 BS (April 1943 to April 2033).', ne: 'यो मिति छैन। Badda लाई वि.सं. २००० देखि २०८९ सम्म थाहा छ।' },
  tithi: { en: 'Tithi', ne: 'तिथि' },
  lunar: { en: 'Tithi is worked out the traditional way, at sunrise in Kathmandu. A printed patro can differ by a day about once a month, so check one before a ritual.', ne: 'तिथि काठमाडौंको सूर्योदयमा परम्परागत तरिकाले निकालिएको हो। महिनाको एक दिनजति छापिएको पात्रोसँग फरक पर्न सक्छ, त्यसैले पूजाआजाअघि पात्रो हेर।' },
  ahead: { en: 'Future BS dates can shift by a day when the official calendar comes out.', ne: 'आधिकारिक पात्रो आएपछि आउने सालको मिति एक दिन तलमाथि हुन सक्छ।' },
} satisfies Record<string, Localized>;

function today(): CalendarDate {
  const now = new Date();
  return { year: now.getFullYear(), month: now.getMonth() + 1, day: now.getDate() };
}
const pad = (n: number) => String(n).padStart(2, '0');
const numeric = (d: CalendarDate) => `${d.year}-${pad(d.month)}-${pad(d.day)}`;
const devanagari = (text: string) => text.replace(/\d/g, (d) => String.fromCharCode(0x0966 + Number(d)));
const written = (d: CalendarDate, calendar: Calendar, lang: Lang) => {
  const month = NAMES[calendar][d.month - 1]![lang];
  return lang === 'ne' ? devanagari(`${d.year} ${month} ${d.day}`) : `${d.day} ${month} ${d.year}`;
};

export function View({ slots, lang }: ToolViewProps) {
  const now = today();
  const start: CalendarDate & { from: Calendar } = slots.from
    ? { from: slots.from as Calendar, year: Number(slots.year), month: Number(slots.month), day: Number(slots.day) }
    : { from: 'ad', ...now };
  const from = useSignal<Calendar>(start.from);
  const year = useSignal(String(start.year));
  const month = useSignal(String(start.month));
  const day = useSignal(String(start.day));

  const set = (calendar: Calendar, date: CalendarDate) => {
    from.value = calendar;
    year.value = String(date.year);
    month.value = String(date.month);
    day.value = String(date.day);
  };
  const shown = useComputed(() => {
    const date = { year: Number(year.value), month: Number(month.value), day: Number(day.value) };
    return from.value === 'bs' ? (bsToAd(date) ? date : undefined) : adToBs(date);
  });
  const typed: CalendarDate = { year: Number(year.value), month: Number(month.value), day: Number(day.value) };
  const other = from.value === 'bs' ? bsToAd(typed) : adToBs(typed);
  const target: Calendar = from.value === 'bs' ? 'ad' : 'bs';
  const ad = from.value === 'ad' ? typed : other;
  const bs = from.value === 'bs' ? typed : other;

  // Counted in the calendar the date was given in, as an office would.
  const span = other && (from.value === 'bs' ? between(typed, adToBs(now)!, (y, m) => bsMonthLength(y, m) ?? 30) : between(typed, now, (y, m) => new Date(y, m, 0).getDate()));
  const past = span && span.years + span.months + span.days > 0 ? span : null;
  const lasted = past && (lang === 'ne' ? devanagari(`${past.years} वर्ष ${past.months} महिना ${past.days} दिन`) : [[past.years, 'year'], [past.months, 'month'], [past.days, 'day']].filter(([n], i) => n || i === 2).map(([n, word]) => `${n} ${word}${n === 1 ? '' : 's'}`).join(', '));
  const number = (label: Localized, signal: typeof year) => (
    <label class="field">
      <span>{label[lang]}</span>
      <input inputMode="numeric" value={signal.value} aria-invalid={!other} onInput={(e) => (signal.value = e.currentTarget.value)} />
    </label>
  );

  // Someone who asked about a date sees the answer first. Everyone else came for the calendar.
  const calendar = <MonthCalendar chosen={shown} today={adToBs(now)} lang={lang} onPick={(date) => set('bs', date)} />;

  return (
    <>
      {!slots.from && calendar}
      <div class="fields">
        <label class="field">
          <span>{TEXT.from[lang]}</span>
          <select
            value={from.value}
            // Keep the same day when the calendar changes.
            onChange={(e) => (other ? set(target, other) : (from.value = e.currentTarget.value as Calendar))}
          >
            <option value="bs">{TEXT.bs[lang]}</option>
            <option value="ad">{TEXT.ad[lang]}</option>
          </select>
        </label>
        {number(TEXT.year, year)}
        <label class="field">
          <span>{TEXT.month[lang]}</span>
          <select value={month.value} onChange={(e) => (month.value = e.currentTarget.value)}>
            {NAMES[from.value].map((name, i) => <option key={i} value={i + 1}>{name[lang]}</option>)}
          </select>
        </label>
        {number(TEXT.day, day)}
      </div>
      {!other || !ad || !bs ? <p class="problem" role="alert">{TEXT.bad[lang]}</p> : (
        <>
          {slots.age && !lasted && <p class="note">{TEXT.born[lang]}</p>}
          {slots.age && lasted && <output class="answer">{lasted}</output>}
          <output class={slots.age && lasted ? 'quiet' : 'answer'}>{written(other, target, lang)} <small>{DAYS[weekday(ad)]![lang]}</small></output>
          <dl class="facts">
            <div><dt>{TEXT.bs[lang]}</dt><dd>{numeric(bs)}</dd></div>
            <div><dt>{TEXT.ad[lang]}</dt><dd>{numeric(ad)}</dd></div>
            {lasted && !slots.age && <div><dt>{TEXT.since[lang]}</dt><dd>{lasted}</dd></div>}
            <div><dt>{TEXT.tithi[lang]}</dt><dd>{tithiText(ad, lang)}</dd></div>
          </dl>
          <p class="quiet">{TEXT.lunar[lang]}</p>
          {bs.year > (adToBs(now)?.year ?? BS_LAST_YEAR) && <p class="note">{TEXT.ahead[lang]}</p>}
        </>
      )}
      <div class="actions"><button onClick={() => set('ad', today())}><DatesIcon />{TEXT.today[lang]}</button></div>
      {slots.from && calendar}
    </>
  );
}
