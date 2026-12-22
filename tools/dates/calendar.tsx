import { useSignal, useSignalEffect, type Signal } from '@preact/signals';
import { BS_FIRST_YEAR, BS_LAST_YEAR, bsMonthLength, bsToAd, tithiOf, weekday, type CalendarDate, type Lang, type Localized } from '@badda/core';
import { NextIcon, PreviousIcon } from '@badda/ui';
import { HOLIDAYS, ONLY } from './holidays';
import { tithiName } from './tithi';
import { AD_NAMES, BS_NAMES, DAYS } from './months';

const TEXT = {
  previous: { en: 'Previous month', ne: 'अघिल्लो महिना' },
  next: { en: 'Next month', ne: 'अर्को महिना' },
  holidays: { en: 'Holidays this month', ne: 'यो महिनाका बिदा' },
  none: { en: 'No public holidays this month apart from Saturdays.', ne: 'यो महिनामा शनिबारबाहेक सार्वजनिक बिदा छैन।' },
  source: { en: 'From the government notice for 2083. Eid and days announced later are not included.', ne: 'सरकारको २०८३ को सूचनाअनुसार। इद र पछि घोषणा भएका बिदा यसमा छैनन्।' },
  unknown: { en: 'Badda has holidays for 2083 only.', ne: 'Badda सँग २०८३ का बिदा मात्र छन्।' },
} satisfies Record<string, Localized>;

const digits = (n: number, lang: Lang) => (lang === 'ne' ? String(n).replace(/\d/g, (d) => String.fromCharCode(0x0966 + Number(d))) : String(n));
const same = (a?: CalendarDate, b?: CalendarDate) => !!a && !!b && a.year === b.year && a.month === b.month && a.day === b.day;

/** A Nepali wall calendar: one BS month, with the AD day in the corner of each square. */
export function MonthCalendar({ chosen, today, lang, onPick }: {
  /** The BS date in the converter. Undefined while it does not exist. */
  chosen: Signal<CalendarDate | undefined>;
  today?: CalendarDate;
  lang: Lang;
  onPick: (date: CalendarDate) => void;
}) {
  const month = useSignal({ year: chosen.value?.year ?? today!.year, month: chosen.value?.month ?? today!.month });
  // Follow the converter, but let people look at other months in between.
  useSignalEffect(() => {
    if (chosen.value) month.value = { year: chosen.value.year, month: chosen.value.month };
  });
  const { year, month: at } = month.value;
  const length = bsMonthLength(year, at)!;
  const first = bsToAd({ year, month: at, day: 1 })!, last = bsToAd({ year, month: at, day: length })!;
  const move = (by: number) => {
    const n = year * 12 + at - 1 + by;
    month.value = { year: Math.floor(n / 12), month: (n % 12) + 1 };
  };
  const holidays = HOLIDAYS[year]?.filter((h) => h.bs[0] === at);
  const name = (list: Localized[], i: number) => list[i - 1]![lang];
  const english = first.year === last.year ? `${name(AD_NAMES, first.month)}/${name(AD_NAMES, last.month)} ${digits(last.year, lang)}`
    : `${name(AD_NAMES, first.month)} ${digits(first.year, lang)}/${name(AD_NAMES, last.month)} ${digits(last.year, lang)}`;

  // Days in a row under one name are one line: "Kartik 1–6 Dashain".
  const lines: { from: number; to: number; text: string }[] = [];
  for (const h of holidays ?? []) {
    const text = h.only ? `${h.name[lang]} (${ONLY[h.only][lang]})` : h.name[lang];
    const before = lines.at(-1);
    if (before?.text === text && before.to === h.bs[1] - 1) before.to = h.bs[1];
    else lines.push({ from: h.bs[1], to: h.bs[1], text });
  }

  return (
    <section class="calendar">
      <header>
        <button type="button" aria-label={TEXT.previous[lang]} disabled={year === BS_FIRST_YEAR && at === 1} onClick={() => move(-1)}><PreviousIcon /></button>
        <h2 aria-live="polite">{name(BS_NAMES, at)} {digits(year, lang)} <small>{english}</small></h2>
        <button type="button" aria-label={TEXT.next[lang]} disabled={year === BS_LAST_YEAR && at === 12} onClick={() => move(1)}><NextIcon /></button>
      </header>
      <table>
        <thead><tr>{DAYS.map((d) => <th key={d.en} scope="col"><abbr title={d[lang]}>{lang === 'ne' ? d.ne.replace('बार', '') : d.en.slice(0, 3)}</abbr></th>)}</tr></thead>
        <tbody>
          {Array.from({ length: Math.ceil((weekday(first) + length) / 7) }, (_, week) => (
            <tr key={week}>
              {DAYS.map((d, column) => {
                const day = week * 7 + column - weekday(first) + 1;
                if (day < 1 || day > length) return <td key={d.en} />;
                const date = { year, month: at, day }, ad = bsToAd(date)!;
                const off = holidays?.filter((h) => h.bs[1] === day) ?? [];
                const moon = tithiOf(ad).number;
                const label = [`${digits(day, lang)} ${name(BS_NAMES, at)}`, d[lang], `${digits(ad.day, lang)} ${name(AD_NAMES, ad.month)}`, tithiName(moon)[lang], ...off.map((h) => h.name[lang])].join(', ');
                return (
                  <td key={d.en}>
                    <button
                      type="button" aria-label={label} aria-pressed={same(date, chosen.value)} aria-current={same(date, today) ? 'date' : undefined}
                      class={column === 6 || off.some((h) => !h.only) ? 'off' : off.length ? 'some' : ''} onClick={() => onPick(date)}
                    >
                      {digits(day, lang)}<small>{digits(ad.day, lang)}</small>
                      {lang === 'ne' ? <i>{tithiName(moon).ne}</i> : moon % 15 === 0 && <i class={moon === 15 ? 'full' : 'new'} />}
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      {!holidays ? <p class="quiet">{TEXT.unknown[lang]}</p> : !lines.length ? <p class="quiet">{TEXT.none[lang]}</p> : (
        <>
          <h3>{TEXT.holidays[lang]}</h3>
          <ul>{lines.map((l) => <li key={l.from + l.text}><b>{digits(l.from, lang)}{l.to > l.from && `–${digits(l.to, lang)}`}</b>{l.text}</li>)}</ul>
          <p class="quiet">{TEXT.source[lang]}</p>
        </>
      )}
    </section>
  );
}
