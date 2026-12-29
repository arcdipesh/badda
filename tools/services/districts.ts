/** The 77 District Administration Offices. The addresses are the ones on https://www.moha.gov.np/offices, read on 29 Dec 2026. Some names are spelled differently there. */
import type { Localized } from '@badda/core';

const ROWS = `
Achham|अछाम
Arghakhanchi|अर्घाखाँची
Baglung|बागलुङ
Baitadi|बैतडी
Bajhang|बझाङ
Bajura|बाजुरा
Banke|बाँके
Bara|बारा
Bardiya|बर्दिया
Bhaktapur|भक्तपुर
Bhojpur|भोजपुर
Chitwan|चितवन
Dadeldhura|डडेल्धुरा
Dailekh|दैलेख
Dang|दाङ
Darchula|दार्चुला
Dhading|धादिङ
Dhankuta|धनकुटा
Dhanusha|धनुषा
Dolakha|दोलखा
Dolpa|डोल्पा
Doti|डोटी
Gorkha|गोरखा
Gulmi|गुल्मी
Humla|हुम्ला
Ilam|इलाम
Jajarkot|जाजरकोट
Jhapa|झापा
Jumla|जुम्ला
Kailali|कैलाली
Kalikot|कालिकोट
Kanchanpur|कञ्चनपुर
Kapilvastu|कपिलवस्तु
Kaski|कास्की
Kathmandu|काठमाडौँ
Kavrepalanchok|काभ्रेपलाञ्चोक
Khotang|खोटाङ
Lalitpur|ललितपुर
Lamjung|लमजुङ
Mahottari|महोत्तरी|mahotari
Makwanpur|मकवानपुर|makawanpur
Manang|मनाङ
Morang|मोरङ
Mugu|मुगु
Mustang|मुस्ताङ
Myagdi|म्याग्दी
Nawalparasi East|नवलपरासी (बर्दघाट सुस्ता पूर्व)|nawalparasieast
Nawalparasi West|नवलपरासी (बर्दघाट सुस्ता पश्चिम)|nawalparasiwest
Nuwakot|नुवाकोट
Okhaldhunga|ओखलढुङ्गा
Palpa|पाल्पा
Panchthar|पाँचथर
Parbat|पर्वत
Parsa|पर्सा
Pyuthan|प्युठान
Ramechhap|रामेछाप
Rasuwa|रसुवा
Rautahat|रौतहट
Rolpa|रोल्पा
Rukum East|रुकुम (पूर्वी भाग)|rukumeast
Rukum West|रुकुम (पश्चिम भाग)|rukumwest
Rupandehi|रुपन्देही
Salyan|सल्यान
Sankhuwasabha|सङ्खुवासभा
Saptari|सप्तरी
Sarlahi|सर्लाही
Sindhuli|सिन्धुली
Sindhupalchok|सिन्धुपाल्चोक|sindhulpalchok
Siraha|सिराहा
Solukhumbu|सोलुखुम्बु
Sunsari|सुनसरी
Surkhet|सुर्खेत
Syangja|स्याङ्जा
Tanahun|तनहुँ|tanahu
Taplejung|ताप्लेजुङ
Terhathum|तेह्रथुम|terathum
Udayapur|उदयपुर`;
export interface District { name: Localized; url: string }
export const DISTRICTS: District[] = ROWS.trim().split('\n').map((row) => {
  const [en, ne, site] = row.split('|') as [string, string, string?];
  return { name: { en, ne }, url: `https://dao${site ?? en.toLowerCase()}.moha.gov.np/` };
});
/** "Kaski ko CDO office": the district in a sentence. Halves of a divided district need the person to choose. */
export const districtIn = (raw: string) => DISTRICTS.find(({ name }) => new RegExp(`(?<![\\p{L}\\p{M}])(?:${name.en}|${name.ne.replace(/[()]/g, '\\$&')})(?:ko|ma)?(?!\\p{L})`, 'iu').test(raw));
