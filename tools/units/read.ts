import { convertMeasure, isMeasureUnit, measureGroup, type CleanQuery, type MeasureUnit, type Slots } from '@badda/core';

/** "5 feet 6 inch lai cm": amounts are added up, a unit without a number is the target. */
export function readMeasure({ tokens, raw }: CleanQuery): Slots {
  const amounts: [number, MeasureUnit][] = [];
  let to: MeasureUnit | undefined;
  tokens.forEach((word, i) => {
    if (!isMeasureUnit(word)) return;
    const before = i > 0 ? Number(tokens[i - 1]) : NaN;
    if (Number.isFinite(before)) amounts.push([before, word]);
    else to = word;
  });
  const from = amounts[0]?.[1];
  if (!from) return { to };
  const group = measureGroup(from);
  let value = amounts.reduce((sum, [n, unit]) => sum + (convertMeasure(n, unit, from) ?? 0), 0);
  if (group === 'temperature') {
    value = amounts[0]![0];
    // Words drop the minus sign, and -5 °C is a normal winter morning.
    if (/(^|\s)[-−]\s?[\d०-९]/.test(raw)) value = -value;
  }
  return { value, from, to: to && measureGroup(to) === group ? to : undefined };
}
