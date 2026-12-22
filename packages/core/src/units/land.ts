/** Nepal land units. Every size is exact in square feet; 1 sq ft is exactly 0.09290304 m². */
export const LAND_UNITS = {
  ropani: 5476,
  aana: 5476 / 16,
  paisa: 5476 / 64,
  daam: 5476 / 256,
  bigha: 72900,
  kattha: 72900 / 20,
  dhur: 72900 / 400,
  sqm: 1 / 0.09290304,
  sqft: 1,
} as const;

export type LandUnit = keyof typeof LAND_UNITS;

export const isLandUnit = (word: string): word is LandUnit => Object.hasOwn(LAND_UNITS, word);

export function convertLand(value: number, from: LandUnit, to: LandUnit): number {
  return from === to ? value : (value * LAND_UNITS[from]) / LAND_UNITS[to];
}

/** Whole ropani, aana and paisa, with daam to 2 places. */
export const toRopaniParts = (value: number, from: LandUnit) => split(convertLand(value, from, 'daam'), [256, 16, 4]);

/** Whole bigha and kattha, with dhur to 2 places. */
export const toBighaParts = (value: number, from: LandUnit) => split(convertLand(value, from, 'dhur'), [400, 20]);

function split(smallest: number, sizes: number[]): number[] {
  // Round first, so 3.9999999 daam becomes the next paisa and not "4 daam".
  let rest = Math.round(smallest * 100);
  const parts = sizes.map((size) => {
    const whole = Math.floor(rest / (size * 100));
    rest -= whole * size * 100;
    return whole;
  });
  return [...parts, rest / 100];
}
