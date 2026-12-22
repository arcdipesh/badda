import { useSignal } from '@preact/signals';
import {
  LAND_UNITS, convertLand, isLandUnit, toBighaParts, toRopaniParts,
  type LandUnit, type Localized, type ToolViewProps,
} from '@badda/core';

const NAMES: Record<LandUnit, Localized> = {
  ropani: { en: 'ropani', ne: 'रोपनी' },
  aana: { en: 'aana', ne: 'आना' },
  paisa: { en: 'paisa', ne: 'पैसा' },
  daam: { en: 'daam', ne: 'दाम' },
  bigha: { en: 'bigha', ne: 'बिघा' },
  kattha: { en: 'kattha', ne: 'कट्ठा' },
  dhur: { en: 'dhur', ne: 'धुर' },
  sqm: { en: 'square metres', ne: 'वर्गमिटर' },
  sqft: { en: 'square feet', ne: 'वर्गफिट' },
};
const UNITS = Object.keys(LAND_UNITS) as LandUnit[];
const TEXT = {
  kitta: { en: 'To draw a plot, trace it from a naksa or divide it, use', ne: 'जग्गाको नक्सा कोर्न, नापी नक्साबाट ट्रेस गर्न वा कित्ताकाट गर्न:' },
  size: { en: 'Land size', ne: 'जग्गाको नाप' },
  unit: { en: 'Unit', ne: 'एकाइ' },
  to: { en: 'Convert to', ne: 'यसमा बदल' },
  every: { en: 'In every unit', ne: 'सबै एकाइमा' },
  hill: { en: 'Ropani-aana-paisa-daam', ne: 'रोपनी-आना-पैसा-दाम' },
  terai: { en: 'Bigha-kattha-dhur', ne: 'बिघा-कट्ठा-धुर' },
  bad: { en: 'Enter a size of 0 or more.', ne: '० वा त्योभन्दा बढी नाप लेख।' },
} satisfies Record<string, Localized>;

const asUnit = (value: unknown, other: LandUnit) => (typeof value === 'string' && isLandUnit(value) ? value : other);
const show = (n: number) => n.toLocaleString('en-IN', { maximumFractionDigits: n !== 0 && n < 1 ? 5 : 3 });

export function View({ slots, lang }: ToolViewProps) {
  const value = useSignal(String(Number(Number(slots.value ?? 1).toFixed(6))));
  const from = useSignal(asUnit(slots.from, 'ropani'));
  const to = useSignal(asUnit(slots.to, from.value === 'sqm' ? 'aana' : 'sqm'));
  const n = value.value.trim() === '' ? NaN : Number(value.value);
  const ok = Number.isFinite(n) && n >= 0;

  const pick = (label: Localized, signal: typeof from) => (
    <label class="field">
      <span>{label[lang]}</span>
      <select value={signal.value} onChange={(e) => (signal.value = asUnit(e.currentTarget.value, 'ropani'))}>
        {UNITS.map((u) => <option key={u} value={u}>{NAMES[u][lang]}</option>)}
      </select>
    </label>
  );

  return (
    <>
      <div class="fields">
        <label class="field">
          <span>{TEXT.size[lang]}</span>
          <input inputMode="decimal" value={value.value} aria-invalid={!ok} onInput={(e) => (value.value = e.currentTarget.value)} />
        </label>
        {pick(TEXT.unit, from)}
        {pick(TEXT.to, to)}
      </div>
      {!ok ? <p class="problem" role="alert">{TEXT.bad[lang]}</p> : (
        <>
          <output class="answer">
            {show(convertLand(n, from.value, to.value))} <small>{NAMES[to.value][lang]}</small>
          </output>
          <h2>{TEXT.every[lang]}</h2>
          <dl class="facts">
            <div><dt>{TEXT.hill[lang]}</dt><dd>{toRopaniParts(n, from.value).join('-')}</dd></div>
            <div><dt>{TEXT.terai[lang]}</dt><dd>{toBighaParts(n, from.value).join('-')}</dd></div>
            {UNITS.filter((u) => u !== from.value).map((u) => (
              <div key={u}><dt>{NAMES[u][lang]}</dt><dd>{show(convertLand(n, from.value, u))}</dd></div>
            ))}
          </dl>
        </>
      )}
      <p class="quiet">{TEXT.kitta[lang]} <a href="https://kitta.cc" target="_blank" rel="noreferrer">Kitta</a></p>
    </>
  );
}
