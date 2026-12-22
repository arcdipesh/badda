import type { Localized } from '@badda/core';

export const BS_NAMES: Localized[] = [
  { en: 'Baisakh', ne: 'वैशाख' }, { en: 'Jestha', ne: 'जेठ' }, { en: 'Asar', ne: 'असार' }, { en: 'Shrawan', ne: 'साउन' },
  { en: 'Bhadra', ne: 'भदौ' }, { en: 'Ashwin', ne: 'असोज' }, { en: 'Kartik', ne: 'कार्तिक' }, { en: 'Mangsir', ne: 'मंसिर' },
  { en: 'Poush', ne: 'पुस' }, { en: 'Magh', ne: 'माघ' }, { en: 'Falgun', ne: 'फागुन' }, { en: 'Chaitra', ne: 'चैत' },
];
export const AD_NAMES: Localized[] = [
  { en: 'January', ne: 'जनवरी' }, { en: 'February', ne: 'फेब्रुअरी' }, { en: 'March', ne: 'मार्च' }, { en: 'April', ne: 'अप्रिल' },
  { en: 'May', ne: 'मे' }, { en: 'June', ne: 'जुन' }, { en: 'July', ne: 'जुलाई' }, { en: 'August', ne: 'अगस्ट' },
  { en: 'September', ne: 'सेप्टेम्बर' }, { en: 'October', ne: 'अक्टोबर' }, { en: 'November', ne: 'नोभेम्बर' }, { en: 'December', ne: 'डिसेम्बर' },
];
export const DAYS: Localized[] = [
  { en: 'Sunday', ne: 'आइतबार' }, { en: 'Monday', ne: 'सोमबार' }, { en: 'Tuesday', ne: 'मंगलबार' }, { en: 'Wednesday', ne: 'बुधबार' },
  { en: 'Thursday', ne: 'बिहीबार' }, { en: 'Friday', ne: 'शुक्रबार' }, { en: 'Saturday', ne: 'शनिबार' },
];

/** Every spelling people use for each month, in calendar order. */
export const BS_SPELLINGS = [
  /^(baisakh|baishakh|vaisakh|वैशाख|बैशाख)$/, /^(jestha|jeth|जेठ|जेष्ठ)$/, /^(asar|ashadh|asadh|असार|आषाढ)$/, /^(shrawan|saun|sawan|साउन|श्रावण)$/,
  /^(bhadra|bhadau|भदौ|भाद्र)$/, /^(ashwin|asoj|aswin|असोज|आश्विन)$/, /^(kartik|kattik|कार्तिक|कात्तिक)$/, /^(mangsir|mansir|मंसिर|मङ्सिर)$/,
  /^(poush|push|pus|paush|पुस|पौष)$/, /^(magh|माघ)$/, /^(falgun|fagun|phagun|phalgun|फागुन|फाल्गुण)$/, /^(chaitra|chait|चैत|चैत्र)$/,
];
export const AD_SPELLINGS = [
  /^jan(uary)?$/, /^feb(ruary)?$/, /^mar(ch)?$/, /^apr(il)?$/, /^may$/, /^june?$/, /^july?$/, /^aug(ust)?$/, /^sept?(ember)?$/, /^oct(ober)?$/, /^nov(ember)?$/, /^dec(ember)?$/,
];
