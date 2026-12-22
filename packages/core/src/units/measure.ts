/**
 * Everyday units, each as a multiple of its group's first unit.
 * Tola, dharni and pathi use the values in Nepal's Standard Weights and Measures Act, 1968.
 */
const DHARNI = 2.3934096;
const PATHI = 4.54596;

export const MEASURES = {
  length: { m: 1, km: 1000, cm: 0.01, mm: 0.001, inch: 0.0254, foot: 0.3048, yard: 0.9144, mile: 1609.344 },
  weight: { kg: 1, gram: 0.001, quintal: 100, tonne: 1000, tola: 0.0116638, pau: DHARNI / 12, dharni: DHARNI, pound: 0.45359237, ounce: 0.028349523125 },
  volume: { litre: 1, ml: 0.001, mana: PATHI / 8, pathi: PATHI, muri: PATHI * 20 },
  temperature: { celsius: 1, fahrenheit: 1 },
} as const;

export type MeasureGroup = keyof typeof MEASURES;
type UnitOf<G> = G extends MeasureGroup ? keyof (typeof MEASURES)[G] : never;
export type MeasureUnit = UnitOf<MeasureGroup>;

const groups = new Map<string, MeasureGroup>(
  Object.entries(MEASURES).flatMap(([group, units]) => Object.keys(units).map((u) => [u, group as MeasureGroup])),
);

export const measureGroup = (unit: string): MeasureGroup | undefined => groups.get(unit);
export const isMeasureUnit = (word: string): word is MeasureUnit => groups.has(word);
export const unitsIn = (group: MeasureGroup) => Object.keys(MEASURES[group]) as MeasureUnit[];

/** Undefined when the units measure different things. */
export function convertMeasure(value: number, from: MeasureUnit, to: MeasureUnit): number | undefined {
  const group = measureGroup(from);
  if (!group || group !== measureGroup(to)) return undefined;
  if (from === to) return value;
  if (group === 'temperature') return from === 'celsius' ? (value * 9) / 5 + 32 : ((value - 32) * 5) / 9;
  const sizes = MEASURES[group] as Record<string, number>;
  return (value * sizes[from]!) / sizes[to]!;
}
