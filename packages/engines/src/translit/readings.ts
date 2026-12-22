/**
 * How a piece of romanized Nepali can be read, with a cost for each reading: 0 is the usual one.
 * The idea and many of the costs come from NepType (MIT, Anup Dhakal and contributors). See docs/CREDITS.md.
 */
export type Reading = readonly [nepali: string, cost: number];

const table = (text: string): Map<string, Reading[]> => new Map(text.trim().split('\n').map((line) => {
  const [roman, ...rest] = line.trim().split(/\s+/);
  return [roman!, rest.map((r): Reading => { const [n, cost = '0'] = r.split(':'); return [n === '-' ? '' : n!, Number(cost)]; })];
}));

export const CONSONANTS = table(`
  ksh क्ष क्श:8
  chh छ च्छ:8
  shh ष:3
  tch च:4
  kh ख
  gh घ
  ch च छ:3
  jh झ
  th थ ठ:3
  dh ध ढ:3
  ph फ
  bh भ
  sh श ष:3 स:5
  ng ङ:2 ं:2 ङ्ग:4
  ny ञ:6 न्य:2
  gy ज्ञ ग्य:3
  jn ज्ञ
  gn ज्ञ:4
  ck क
  rh ढ:6
  tt त्त:1 ट्ट:3
  dd द्द:1 ड्ड:3
  k क
  g ग
  c क:2 च:5 स:6
  j ज
  t त ट:3
  d द ड:3
  n न ण:4 ङ:6 ञ:6
  p प फ:9
  b ब व:5 भ:9
  m म
  y य
  r र
  l ल
  w व
  v व भ:9
  s स श:4 ष:7
  h ह
  f फ
  q क
  x छ:1 क्स:2 क्ष:5
  z ज
`);

/** After a consonant, "-" is the short "a" that is not written. */
export const SIGNS = table(`
  aau ाउ ाऊ:3
  aai ाइ ाई:2
  aa ा
  ai ै ाइ:2 ाई:2
  au ौ ाउ:2 ाऊ:4
  ee ी ि:4
  ii ी ि:4
  oo ू ु:2
  uu ू ु:2
  ou ौ:3 ाउ:5
  ri ृ:3
  ay े:5
  ey े:3
  a - ा:3
  i ि ी:2
  u ु ू:3
  e े
  o ो
  y ी:4 ि:6
`);

/** At the start of a word, or after another vowel. */
export const VOWELS = table(`
  aau आउ आऊ:3
  aai आइ आई:2
  aa आ
  ai ऐ आइ:2 आई:3
  au औ आउ:2
  ee ई इ:3
  ii ई इ:3
  oo ऊ उ:2
  uu ऊ उ:2
  ou औ:3
  ri ऋ:4
  ye ए:3
  yi इ:3 ई:3
  wo ओ:4
  a अ आ:3
  i इ ई:2
  u उ ऊ:2
  e ए
  o ओ
`);

export const COST = {
  /** Two consonants side by side: joined ("गर्नु"), or with a silent "a" between ("सरकार"). */
  join: 0, silent: 3, silentBeforeGlide: 6,
  /** A word that ends in a consonant: "छन्" against "घर". */
  endJoined: 5,
  /** Nasal marks typed as n or m, and marks nobody typed ("jadai" for जाँदै). */
  anusvara: 1, chandrabindu: 3, untypedMark: 5,
  /** "kk" for a single क. */
  double: 3, single: 6,
  /** "gareko" ending "e" after "aa": a glide nobody typed or an extra one. */
  glide: 3,
  /** A known word with a joined ending: घर + को. */
  ending: 3,
};
