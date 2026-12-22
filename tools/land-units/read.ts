import { convertLand, isLandUnit, type CleanQuery, type LandUnit, type Slots } from '@badda/core';

/** "2 ropani 3 aana lai sqft": numbers with a unit are added up, a unit on its own is the target. */
export function readLand({ tokens }: CleanQuery): Slots {
  const amounts: [number, LandUnit][] = [];
  let to: LandUnit | undefined;
  tokens.forEach((word, i) => {
    if (!isLandUnit(word)) return;
    const before = Number(tokens[i - 1]);
    if (i > 0 && Number.isFinite(before)) amounts.push([before, word]);
    else to = word;
  });
  const from = amounts[0]?.[1];
  if (!from) return { to };
  return { value: amounts.reduce((sum, [n, unit]) => sum + convertLand(n, unit, from), 0), from, to };
}
