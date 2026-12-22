import { useSignal } from '@preact/signals';
import {
  MEASURES, convertMeasure, isMeasureUnit, measureGroup, unitsIn,
  type Localized, type MeasureGroup, type MeasureUnit, type ToolViewProps,
} from '@badda/core';

const NAMES: Record<MeasureUnit, Localized> = {
  m: { en: 'metres', ne: 'मिटर' }, km: { en: 'kilometres', ne: 'किलोमिटर' }, cm: { en: 'centimetres', ne: 'सेन्टिमिटर' }, mm: { en: 'millimetres', ne: 'मिलिमिटर' },
  inch: { en: 'inches', ne: 'इन्च' }, foot: { en: 'feet', ne: 'फिट' }, yard: { en: 'yards', ne: 'गज' }, mile: { en: 'miles', ne: 'माइल' },
  kg: { en: 'kilograms', ne: 'किलोग्राम' }, gram: { en: 'grams', ne: 'ग्राम' }, quintal: { en: 'quintal', ne: 'क्विन्टल' }, tonne: { en: 'tonnes', ne: 'टन' },
  tola: { en: 'tola', ne: 'तोला' }, pau: { en: 'pau', ne: 'पाउ' }, dharni: { en: 'dharni', ne: 'धार्नी' }, pound: { en: 'pounds', ne: 'पाउन्ड' }, ounce: { en: 'ounces', ne: 'आउन्स' },
  litre: { en: 'litres', ne: 'लिटर' }, ml: { en: 'millilitres', ne: 'मिलिलिटर' }, mana: { en: 'mana', ne: 'माना' }, pathi: { en: 'pathi', ne: 'पाथी' }, muri: { en: 'muri', ne: 'मुरी' },
  celsius: { en: '°C', ne: '°C' }, fahrenheit: { en: '°F', ne: '°F' },
};
const GROUPS: Record<MeasureGroup, Localized> = {
  length: { en: 'Length', ne: 'लम्बाइ' }, weight: { en: 'Weight', ne: 'तौल' }, volume: { en: 'Volume', ne: 'आयतन' }, temperature: { en: 'Temperature', ne: 'तापक्रम' },
};
/** What people usually want next. */
const USUAL: Partial<Record<MeasureUnit, MeasureUnit>> = { tola: 'gram', gram: 'tola', pau: 'gram', dharni: 'kg', kg: 'dharni', foot: 'm', m: 'foot', inch: 'cm', cm: 'inch', km: 'mile', mile: 'km', pathi: 'litre', mana: 'ml', muri: 'litre', litre: 'mana', celsius: 'fahrenheit' };
const TEXT = {
  amount: { en: 'Amount', ne: 'परिमाण' },
  unit: { en: 'Unit', ne: 'एकाइ' },
  to: { en: 'Convert to', ne: 'यसमा बदल' },
  every: { en: 'In every unit', ne: 'सबै एकाइमा' },
  bad: { en: 'Enter a number.', ne: 'संख्या लेख।' },
  pau: { en: 'A pau here is 1/12 dharni, about 199 g. Many shops use 200 or 250 g.', ne: 'यहाँ १ पाउ भनेको धार्नीको १/१२, करिब १९९ ग्राम हो। धेरै पसलमा २०० वा २५० ग्राम चल्छ।' },
} satisfies Record<string, Localized>;

const usual = (from: MeasureUnit) => USUAL[from] ?? unitsIn(measureGroup(from)!).find((u) => u !== from)!;
const show = (n: number) => n.toLocaleString('en-IN', Math.abs(n) >= 1 || n === 0 ? { maximumFractionDigits: 4 } : { maximumSignificantDigits: 5 });

export function View({ slots, lang }: ToolViewProps) {
  const first: MeasureUnit = typeof slots.from === 'string' && isMeasureUnit(slots.from) ? slots.from : 'tola';
  const value = useSignal(String(Number(Number(slots.value ?? 1).toFixed(6))));
  const from = useSignal(first);
  const to = useSignal<MeasureUnit>(typeof slots.to === 'string' && isMeasureUnit(slots.to) && measureGroup(slots.to) === measureGroup(first) ? slots.to : usual(first));
  const n = value.value.trim() === '' ? NaN : Number(value.value);
  const units = unitsIn(measureGroup(from.value)!);

  return (
    <>
      <div class="fields">
        <label class="field">
          <span>{TEXT.amount[lang]}</span>
          <input inputMode={measureGroup(from.value) === 'temperature' ? 'text' : 'decimal'} value={value.value} aria-invalid={!Number.isFinite(n)} onInput={(e) => (value.value = e.currentTarget.value)} />
        </label>
        <label class="field">
          <span>{TEXT.unit[lang]}</span>
          <select
            value={from.value}
            onChange={(e) => {
              const next = e.currentTarget.value as MeasureUnit;
              if (measureGroup(next) !== measureGroup(from.value) || next === to.value) to.value = usual(next);
              from.value = next;
            }}
          >
            {(Object.keys(MEASURES) as MeasureGroup[]).map((g) => (
              <optgroup key={g} label={GROUPS[g][lang]}>{unitsIn(g).map((u) => <option key={u} value={u}>{NAMES[u][lang]}</option>)}</optgroup>
            ))}
          </select>
        </label>
        <label class="field">
          <span>{TEXT.to[lang]}</span>
          <select value={to.value} onChange={(e) => (to.value = e.currentTarget.value as MeasureUnit)}>
            {units.map((u) => <option key={u} value={u}>{NAMES[u][lang]}</option>)}
          </select>
        </label>
      </div>
      {!Number.isFinite(n) ? <p class="problem" role="alert">{TEXT.bad[lang]}</p> : (
        <>
          <output class="answer">{show(convertMeasure(n, from.value, to.value)!)} <small>{NAMES[to.value][lang]}</small></output>
          {(from.value === 'pau' || to.value === 'pau') && <p class="note">{TEXT.pau[lang]}</p>}
          {units.length > 2 && (
            <>
              <h2>{TEXT.every[lang]}</h2>
              <dl class="facts">
                {units.filter((u) => u !== from.value).map((u) => (
                  <div key={u}><dt>{NAMES[u][lang]}</dt><dd>{show(convertMeasure(n, from.value, u)!)}</dd></div>
                ))}
              </dl>
            </>
          )}
        </>
      )}
    </>
  );
}
