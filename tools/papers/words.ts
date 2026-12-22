import type { Localized, PaperQuery, PaperResults } from '@badda/core';

export const SCOPE: Record<PaperQuery['scope'], Localized> = {
  both: { en: 'About Nepal or from Nepal', ne: 'नेपालबारे वा नेपालबाट' },
  about: { en: 'About Nepal', ne: 'नेपालबारे' },
  by: { en: 'By people working in Nepal', ne: 'नेपालमा काम गर्नेले लेखेका' },
  nepjol: { en: 'Nepal Journals Online only', ne: 'Nepal Journals Online मात्र' },
};
export const ORDER = {
  best: { en: 'Free first, then best match', ne: 'सित्तैमा पढ्न मिल्ने पहिले' },
  new: { en: 'Newest first', ne: 'नयाँ पहिले' },
  cited: { en: 'Most cited first', ne: 'धेरै उद्धृत पहिले' },
} satisfies Record<string, Localized>;
export const TEXT = {
  find: { en: 'Search', ne: 'खोज' },
  list: { en: 'My list', ne: 'मेरो सूची' },
  topic: { en: 'What are the papers about?', ne: 'केबारे लेख?' },
  scope: { en: 'Which papers', ne: 'कस्ता लेख' },
  author: { en: 'Writer (optional)', ne: 'लेखक (नभए पनि हुन्छ)' },
  since: { en: 'Since (optional)', ne: 'ईस्वी सन् देखि' },
  go: { en: 'Search papers', ne: 'लेख खोज' },
  order: { en: 'Order', ne: 'क्रम' },
  onlyFree: { en: 'Only papers I can read free', ne: 'सित्तैमा पढ्न मिल्ने मात्र' },
  private: { en: 'Your search words go to OpenAlex and Crossref, the open catalogues of research. Nothing else is sent, and your list stays on this device.', ne: 'खोजेका शब्द OpenAlex र Crossref मा जान्छन्। अरू केही जाँदैन, र तिम्रो सूची यही डिभाइसमा रहन्छ।' },
  example: { en: 'See a saved example', ne: 'सेभ गरेको नमुना हेर' },
  saved: { en: 'A saved search for “construction delay”, from 22 December 2026.', ne: '“construction delay” को सेभ गरेको खोज, २२ डिसेम्बर २०२६ को।' },
  read: { en: 'Read free', ne: 'सित्तैमा पढ' },
  page: { en: 'Open page', ne: 'पेज खोल' },
  keep: { en: 'Save', ne: 'सेभ गर' },
  kept: { en: 'Saved', ne: 'सेभ भयो' },
  cite: { en: 'Cite', ne: 'उद्धरण' },
  copied: { en: 'Copied', ne: 'कपी भयो' },
  abstract: { en: 'Summary', ne: 'सार' },
  cited: { en: 'Cited {n} times', ne: '{n} पटक उद्धृत' },
  free: { en: 'Free to read', ne: 'सित्तैमा पढ्न मिल्ने' },
  from: { en: 'From Nepal', ne: 'नेपालबाट' },
  others: { en: 'and {n} more', ne: 'र अरू {n} जना' },
  retracted: { en: 'This paper was withdrawn. Do not rely on it.', ne: 'यो लेख फिर्ता लिइएको हो। यसमा भर नपर।' },
  hijacked: { en: 'This journal may be a fake copy of a real one. Check before you cite it.', ne: 'यो जर्नल नक्कली हुन सक्छ। उद्धृत गर्नुअघि जाँच।' },
  more: { en: 'Show more', ne: 'अरू देखाऊ' },
  none: { en: 'None of these can be read free.', ne: 'यीमध्ये सित्तैमा पढ्न मिल्ने छैन।' },
  empty: { en: 'Nothing here yet. Tap Save on a paper to keep it.', ne: 'अहिले केही छैन। लेखमा “सेभ गर” थिच।' },
  apa: { en: 'Copy all as APA', ne: 'सबै APA मा कपी गर' },
  ris: { en: 'Save for Zotero or Mendeley', ne: 'Zotero वा Mendeley का लागि सेभ गर' },
  bib: { en: 'Save for LaTeX', ne: 'LaTeX का लागि सेभ गर' },
  full: { en: 'Your list is full. Remove some papers first.', ne: 'सूची भरियो। पहिले केही हटाऊ।' },
  check: { en: 'Check each citation before you hand it in. Catalogues make mistakes in names and years.', ne: 'बुझाउनुअघि हरेक उद्धरण जाँच। सूचीमा नाम र साल गलत हुन सक्छ।' },
  engine: { en: 'Engine', ne: 'इन्जिन' },
} satisfies Record<string, Localized>;
export const STATE: Record<Exclude<PaperResults['sources'][number]['state'], 'ok'>, Localized> = {
  busy: { en: '{name} has reached its limit for now, so some papers may be missing.', ne: '{name} को सीमा अहिलेलाई सकियो, त्यसैले केही लेख छुटेका हुन सक्छन्।' },
  failed: { en: '{name} did not answer, so some papers may be missing.', ne: '{name} ले जवाफ दिएन, त्यसैले केही लेख छुटेका हुन सक्छन्।' },
};
