/** Devanagari digits to 0-9. */
export const plainDigits = (text: string) => text.replace(/[०-९]/g, (d) => String(d.charCodeAt(0) - 0x0966));

/** "-1234567.5" becomes "-12,34,567.5", grouped the Nepali way. */
export function groupDigits(decimal: string): string {
  const [, sign, whole, rest] = /^(-?)(\d+)(.*)$/.exec(decimal) ?? [];
  if (whole === undefined) return decimal;
  return sign + whole.replace(/(\d)(?=(\d\d)+\d$)/g, '$1,') + rest;
}
