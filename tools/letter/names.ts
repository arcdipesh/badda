/**
 * Names in Nepali letters. The typing engine knows words, and gets names wrong: it writes "Thapa" as थप.
 * Only names from this list go into a letter by themselves. Everything else is offered, and the person decides.
 */
const PEOPLE = `
acharya आचार्य|adhikari अधिकारी|aryal अर्याल|bajgain बजगाईं|bajracharya वज्राचार्य|bam बम|baniya बानियाँ|baral बराल|basnet बस्नेत|bhandari भण्डारी|bhatta भट्ट|bhattarai भट्टराई|bhusal भुसाल|bishwokarma विश्वकर्मा|bista विष्ट|bogati बोगटी|bohara बोहरा|budhathoki बुढाथोकी
chand चन्द|chaudhary चौधरी|chhetri क्षेत्री|dahal दाहाल|dangol डंगोल|devkota देवकोटा|dhakal ढकाल|dhital धिताल|dhungana ढुङ्गाना|dhungel ढुङ्गेल|gautam गौतम|ghimire घिमिरे|giri गिरी|gupta गुप्ता|gurung गुरुङ|gyawali ज्ञवाली|humagain हुमागाईं|jha झा|joshi जोशी
kafle काफ्ले|kandel कँडेल|karki कार्की|katuwal कटुवाल|khadka खड्का|khanal खनाल|koirala कोइराला|kunwar कुँवर|kushwaha कुशवाहा|lama लामा|lamichhane लामिछाने|limbu लिम्बु|luitel लुइँटेल|magar मगर|maharjan महर्जन|mahato महतो|mainali मैनाली|malla मल्ल|manandhar मानन्धर|mandal मण्डल|mishra मिश्र
nakarmi नकर्मी|nepal नेपाल|nepali नेपाली|neupane न्यौपाने|niraula निरौला|ojha ओझा|oli ओली|pandey पाण्डे|panta पन्त|parajuli पराजुली|pariyar परियार|paudel पौडेल|phuyal फुयाल|pokharel पोखरेल|poudel पौडेल|pradhan प्रधान|pyakurel प्याकुरेल|rai राई|rana राना|raut राउत|rawal रावल|regmi रेग्मी|rijal रिजाल|rimal रिमाल|rokaya रोकाया
sah साह|sapkota सापकोटा|shah शाह|shahi शाही|shakya शाक्य|sharma शर्मा|sherpa शेर्पा|shrestha श्रेष्ठ|sigdel सिग्देल|silwal सिलवाल|singh सिंह|subedi सुवेदी|sunar सुनार|tamang तामाङ|thakur ठाकुर|thakuri ठकुरी|thapa थापा|tharu थारू|timalsina तिमल्सिना|timilsina तिमिल्सिना|tiwari तिवारी|tuladhar तुलाधर|upadhyay उपाध्याय|upreti उप्रेती|wagle वाग्ले|yadav यादव
anil अनिल|anita अनिता|arjun अर्जुन|bahadur बहादुर|bikash विकास|bimala विमला|binod विनोद|bishnu विष्णु|deepak दीपक|devi देवी|dinesh दिनेश|dipak दीपक|dipesh दिपेश|ganesh गणेश|gita गीता|gopal गोपाल|hari हरि|kabita कविता|kamala कमला|kiran किरण|krishna कृष्ण|kumar कुमार|kumari कुमारी|lal लाल|laxmi लक्ष्मी|mahesh महेश|maya माया|mohan मोहन
nabin नवीन|nirmala निर्मला|parbati पार्वती|pooja पूजा|prakash प्रकाश|prasad प्रसाद|puja पूजा|radha राधा|raj राज|rajesh राजेश|ram राम|ramesh रमेश|sagar सागर|sanjay सञ्जय|santosh सन्तोष|saraswati सरस्वती|sarita सरिता|shiva शिव|shyam श्याम|sita सीता|suman सुमन|sunil सुनिल|sunita सुनिता|suresh सुरेश`;
/** All 77. */
const PLACES = `
achham अछाम|arghakhanchi अर्घाखाँची|baglung बागलुङ|baitadi बैतडी|bajhang बझाङ|bajura बाजुरा|banke बाँके|bara बारा|bardiya बर्दिया|bhaktapur भक्तपुर|bhojpur भोजपुर|chitwan चितवन|dadeldhura डडेल्धुरा|dailekh दैलेख|dang दाङ|darchula दार्चुला|dhading धादिङ|dhankuta धनकुटा|dhanusha धनुषा|dolakha दोलखा
dolpa डोल्पा|doti डोटी|gorkha गोरखा|gulmi गुल्मी|humla हुम्ला|ilam इलाम|jajarkot जाजरकोट|jhapa झापा|jumla जुम्ला|kailali कैलाली|kalikot कालिकोट|kanchanpur कञ्चनपुर|kapilvastu कपिलवस्तु|kaski कास्की|kathmandu काठमाडौँ|kavrepalanchok काभ्रेपलाञ्चोक|khotang खोटाङ|lalitpur ललितपुर|lamjung लमजुङ|mahottari महोत्तरी
makwanpur मकवानपुर|manang मनाङ|morang मोरङ|mugu मुगु|mustang मुस्ताङ|myagdi म्याग्दी|nawalpur नवलपुर|nuwakot नुवाकोट|okhaldhunga ओखलढुङ्गा|palpa पाल्पा|panchthar पाँचथर|parasi परासी|parbat पर्वत|parsa पर्सा|pyuthan प्युठान|ramechhap रामेछाप|rasuwa रसुवा|rautahat रौतहट|rolpa रोल्पा|rukum east रुकुम पूर्व|rukum west रुकुम पश्चिम|rupandehi रूपन्देही
salyan सल्यान|sankhuwasabha सङ्खुवासभा|saptari सप्तरी|sarlahi सर्लाही|sindhuli सिन्धुली|sindhupalchok सिन्धुपाल्चोक|siraha सिराहा|solukhumbu सोलुखुम्बु|sunsari सुनसरी|surkhet सुर्खेत|syangja स्याङ्जा|tanahun तनहुँ|taplejung ताप्लेजुङ|terhathum तेह्रथुम|udayapur उदयपुर`;
const table = (text: string) => new Map(text.trim().split(/[|\n]/).map((pair) => { const at = pair.search(/\s[\u0900-\u097f]/); return [pair.slice(0, at), pair.slice(at + 1)] as const; }));
const people = table(PEOPLE), places = table(PLACES);
export const DISTRICTS = [...places].map(([en, ne]) => ({ en: en.replace(/(^|\s)\p{L}/gu, (c) => c.toUpperCase()), ne }));

/** A name or a district in Nepali letters, only when every word of it is known. */
export function nepaliName(text: string): string | null {
  const plain = text.trim().toLowerCase().replace(/\s+/g, ' '), place = places.get(plain);
  if (place) return place;
  const words = plain.split(' ').map((w) => people.get(w.replace(/\./g, '')));
  return plain && words.every(Boolean) ? words.join(' ') : null;
}
/** A district is written the way the letter is. */
export const districtIn = (text: string, lang: 'en' | 'ne') => DISTRICTS.find((d) => d.ne === text.trim() || d.en.toLowerCase() === text.trim().toLowerCase())?.[lang];
