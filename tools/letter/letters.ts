/**
 * The letters Badda can write. Every sentence stands here in full, in both languages: nothing is made up on the way.
 * First-person verbs that differ for men and women ("गरेको/गरेकी छु") are avoided, so one text fits everyone.
 */
import type { Lang, Localized } from '@badda/core';

export type Field =
  | 'name' | 'phone' | 'district' | 'palika' | 'ward' | 'office' | 'place' | 'reason' | 'from' | 'days' | 'since' | 'purpose' | 'other' | 'relation' | 'item' | 'post'
  | 'old' | 'education' | 'experience' | 'year' | 'level' | 'subject' | 'body' | 'attached';
export type Filled = Partial<Record<Field, string>>;
export interface Letter { date: string; to: string[]; subject: string; greeting: string; body: string[]; attached: string[]; sign: string[] }

export interface Kind {
  id: string;
  label: Localized;
  /** Asked for on top of who the person is. */
  fields: Field[];
  /** Ready answers for a field. People can still write their own. */
  choices?: Partial<Record<Field, Localized[]>>;
  to: (v: Value) => Record<Lang, string[]>;
  subject: (v: Value) => Record<Lang, string>;
  body: (v: Value) => Record<Lang, string[]>;
  attached?: Record<Lang, string>;
  /** Offices ask people to declare that it is true. */
  declares?: boolean;
}
/** What was filled in, or dots to write on. */
export type Value = (field: Field, dots?: number) => string;

const ID: Record<Lang, string> = { en: 'Copy of my Nepali citizenship certificate', ne: 'नेपाली नागरिकताको प्रमाणपत्रको प्रतिलिपि' };
const live = (v: Value): Record<Lang, string> => ({ ne: `${v('district', 12)} जिल्ला, ${v('palika', 18)}, वडा नं. ${v('ward', 4)}`, en: `${v('palika', 18)}-${v('ward', 4)}, ${v('district', 12)}` });
const wardOffice = (v: Value): Record<Lang, string[]> => ({ ne: ['श्रीमान् वडा अध्यक्षज्यू,', `${v('palika', 18)}, वडा नं. ${v('ward', 4)} को कार्यालय,`, `${v('district', 12)}।`], en: ['The Ward Chairperson,', `Ward No. ${v('ward', 4)}, ${v('palika', 18)},`, `${v('district', 12)}.`] });
const PLEASE = { ne: 'आवश्यक कागजात यसैसाथ संलग्न छन्।', en: 'The required documents are attached.' };

export const KINDS: Kind[] = [
  {
    id: 'leave', label: { en: 'Leave', ne: 'बिदा' }, fields: ['office', 'place', 'reason', 'from', 'days'],
    choices: { reason: [{ en: 'I am unwell', ne: 'स्वास्थ्य ठीक नभएकोले' }, { en: 'of work at home', ne: 'घरायसी काम परेकोले' }, { en: 'of a wedding in my family', ne: 'परिवारमा विवाह परेकोले' }, { en: 'I have an examination', ne: 'परीक्षा भएकोले' }, { en: 'of a death in my family', ne: 'परिवारमा मृत्यु भएकोले' }] },
    to: (v) => ({ ne: ['श्रीमान् प्रमुखज्यू,', `${v('office')},`, `${v('place', 16)}।`], en: ['The Head,', `${v('office')},`, `${v('place', 16)}.`] }),
    subject: () => ({ ne: 'बिदा पाऊँ।', en: 'Request for leave' }),
    body: (v) => ({
      ne: [`उपर्युक्त विषयमा ${v('reason')} मिति ${v('from', 14)} देखि ${v('days', 5)} दिन उपस्थित हुन नसक्ने व्यहोरा अनुरोध छ। उक्त अवधिको बिदा स्वीकृत गरिदिनुहुन विनम्र अनुरोध गर्दछु।`],
      en: [`I will not be able to attend for ${v('days', 5)} day(s) from ${v('from', 14)}, because ${v('reason')}. I kindly request you to approve my leave for this period.`],
    }),
  },
  {
    id: 'address', label: { en: 'Old and new address', ne: 'ठेगाना प्रमाणित' }, fields: ['old', 'purpose'], declares: true,
    to: wardOffice, subject: () => ({ ne: 'ठेगाना प्रमाणित गरिपाऊँ।', en: 'Request to certify an address' }),
    body: (v) => ({
      ne: [`उपर्युक्त विषयमा मेरो कागजातमा उल्लेख भएको साविकको ठेगाना ${v('old', 40)} हाल ${live(v).ne} मा पर्ने व्यहोरा अनुरोध छ।`, `${v('purpose')} प्रयोजनका लागि साविक र हालको ठेगाना एउटै भएको सिफारिस आवश्यक परेकोले यो निवेदन पेश गर्दछु। ${PLEASE.ne} नियमानुसार सिफारिस उपलब्ध गराइदिनुहुन अनुरोध गर्दछु।`],
      en: [`The old address in my documents, ${v('old', 40)}, is now ${live(v).en}.`, `I need a recommendation that the old and the present address are the same place, for ${v('purpose')}. ${PLEASE.en} I kindly request you to issue it as per the rules.`],
    }), attached: ID,
  },
  {
    id: 'residence', label: { en: 'Residence recommendation', ne: 'बसोबास सिफारिस' }, fields: ['since', 'purpose'], declares: true,
    to: wardOffice, subject: () => ({ ne: 'बसोबास सिफारिस पाऊँ।', en: 'Request for a residence recommendation' }),
    body: (v) => ({
      ne: [`उपर्युक्त विषयमा मेरो बसोबास ${v('since', 14)} देखि ${live(v).ne} मा रहेको व्यहोरा अनुरोध छ।`, `${v('purpose')} प्रयोजनका लागि बसोबास सिफारिस आवश्यक परेकोले यो निवेदन पेश गर्दछु। ${PLEASE.ne} नियमानुसार सिफारिस उपलब्ध गराइदिनुहुन अनुरोध गर्दछु।`],
      en: [`I have been living at ${live(v).en} since ${v('since', 14)}.`, `I need a residence recommendation for ${v('purpose')}. ${PLEASE.en} I kindly request you to issue it as per the rules.`],
    }), attached: ID,
  },
  {
    id: 'relationship', label: { en: 'Relationship certificate', ne: 'नाता प्रमाणित' }, fields: ['other', 'relation', 'purpose'], declares: true,
    to: wardOffice, subject: () => ({ ne: 'नाता प्रमाणित गरिपाऊँ।', en: 'Request for a relationship certificate' }),
    body: (v) => ({
      ne: [`उपर्युक्त विषयमा ${live(v).ne} बस्ने ${v('other')} सँग मेरो ${v('relation', 16)} को नाता रहेको व्यहोरा अनुरोध छ।`, `${v('purpose')} प्रयोजनका लागि सो नाता प्रमाणित गर्न आवश्यक परेकोले यो निवेदन पेश गर्दछु। ${PLEASE.ne} नियमानुसार नाता प्रमाणित गरिदिनुहुन अनुरोध गर्दछु।`],
      en: [`${v('other')}, living at ${live(v).en}, is related to me as follows: ${v('relation', 16)}.`, `I need this relationship certified for ${v('purpose')}. ${PLEASE.en} I kindly request you to certify it as per the rules.`],
    }), attached: { ne: `${ID.ne}\nनाता सम्बन्धित व्यक्तिको नागरिकता वा जन्मदर्ताको प्रतिलिपि\nदुवै जनाको फोटो`, en: `${ID.en}\nCopy of the other person's citizenship or birth registration\nPhotos of both persons` },
  },
  {
    id: 'citizenship', label: { en: 'Citizenship recommendation', ne: 'नागरिकता सिफारिस' }, fields: [], declares: true,
    to: wardOffice, subject: () => ({ ne: 'नागरिकताको सिफारिस पाऊँ।', en: 'Request for a citizenship recommendation' }),
    body: (v) => ({
      ne: [`उपर्युक्त विषयमा मेरो स्थायी ठेगाना ${live(v).ne} रहेको व्यहोरा अनुरोध छ।`, `नेपाली नागरिकताको प्रमाणपत्र प्राप्त गर्न सिफारिस आवश्यक परेकोले यो निवेदन पेश गर्दछु। ${PLEASE.ne} नियमानुसार सिफारिस गरिदिनुहुन अनुरोध गर्दछु।`],
      en: [`My permanent address is ${live(v).en}.`, `I need a recommendation to receive my Nepali citizenship certificate. ${PLEASE.en} I kindly request you to issue it as per the rules.`],
    }), attached: { ne: 'जन्मदर्ताको प्रमाणपत्रको प्रतिलिपि\nबाबु वा आमाको नागरिकताको प्रतिलिपि\nपासपोर्ट साइजको फोटो', en: "Copy of my birth registration certificate\nCopy of my father's or mother's citizenship certificate\nPassport size photos" },
  },
  {
    id: 'citizenship-copy', label: { en: 'Copy of citizenship', ne: 'नागरिकताको प्रतिलिपि' }, fields: ['reason'], declares: true,
    choices: { reason: [{ en: 'it is lost', ne: 'हराएकोले' }, { en: 'it is torn', ne: 'च्यातिएकोले' }, { en: 'it can no longer be read', ne: 'अक्षर नबुझिने भएकोले' }] },
    to: (v) => ({ ne: ['श्रीमान् प्रमुख जिल्ला अधिकारीज्यू,', 'जिल्ला प्रशासन कार्यालय,', `${v('district', 14)}।`], en: ['The Chief District Officer,', 'District Administration Office,', `${v('district', 14)}.`] }),
    subject: () => ({ ne: 'नागरिकताको प्रतिलिपि पाऊँ।', en: 'Request for a copy of my citizenship certificate' }),
    body: (v) => ({
      ne: [`उपर्युक्त विषयमा यस कार्यालयबाट जारी भएको मेरो नेपाली नागरिकताको प्रमाणपत्र (नं. ${'.'.repeat(20)}, जारी मिति ${'.'.repeat(16)}) ${v('reason')} प्रतिलिपि आवश्यक परेको व्यहोरा अनुरोध छ।`, `${PLEASE.ne} नियमानुसार प्रतिलिपि उपलब्ध गराइदिनुहुन अनुरोध गर्दछु।`],
      en: [`I need a copy of the citizenship certificate issued to me by this office (No. ${'.'.repeat(20)}, issued on ${'.'.repeat(16)}), because ${v('reason')}.`, `${PLEASE.en} I kindly request you to issue the copy as per the rules.`],
    }), attached: { ne: 'वडा कार्यालयको सिफारिस\nपुरानो नागरिकता वा त्यसको प्रतिलिपि (भएमा)\nपासपोर्ट साइजको फोटो', en: 'Recommendation from the ward office\nThe old certificate or a copy of it, if available\nPassport size photos' },
  },
  {
    id: 'electricity', label: { en: 'Electricity meter', ne: 'बिजुली मिटर' }, fields: ['office', 'place'], declares: true,
    to: (v) => ({ ne: ['श्रीमान् प्रमुखज्यू,', 'नेपाल विद्युत् प्राधिकरण,', `${v('office')},`, `${v('place', 16)}।`], en: ['The Chief,', 'Nepal Electricity Authority,', `${v('office')},`, `${v('place', 16)}.`] }),
    subject: () => ({ ne: 'विद्युत् मिटर जडान गरिपाऊँ।', en: 'Request for a new electricity meter' }),
    body: (v) => ({
      ne: [`उपर्युक्त विषयमा ${live(v).ne} मा रहेको मेरो घरमा नयाँ विद्युत् मिटर जडान गर्न आवश्यक परेको व्यहोरा अनुरोध छ।`, `${PLEASE.ne} नियमानुसार लाग्ने दस्तुर लिई मिटर जडान गरिदिनुहुन अनुरोध गर्दछु।`],
      en: [`I need a new electricity meter at my house at ${live(v).en}.`, `${PLEASE.en} I kindly request you to install the meter as per the rules, on payment of the fee.`],
    }), attached: { ne: `${ID.ne}\nजग्गाधनी प्रमाणपुर्जाको प्रतिलिपि\nनक्सा पास वा वडा कार्यालयको सिफारिस`, en: `${ID.en}\nCopy of the land ownership certificate\nBuilding permit or a recommendation from the ward office` },
  },
  {
    id: 'water', label: { en: 'Water connection', ne: 'खानेपानी धारा' }, fields: ['office', 'place'], declares: true,
    to: (v) => ({ ne: ['श्रीमान् प्रमुखज्यू,', `${v('office')},`, `${v('place', 16)}।`], en: ['The Chief,', `${v('office')},`, `${v('place', 16)}.`] }),
    subject: () => ({ ne: 'खानेपानीको धारा जडान गरिपाऊँ।', en: 'Request for a water connection' }),
    body: (v) => ({
      ne: [`उपर्युक्त विषयमा ${live(v).ne} मा रहेको मेरो घरमा खानेपानीको धारा जडान गर्न आवश्यक परेको व्यहोरा अनुरोध छ।`, `${PLEASE.ne} नियमानुसार लाग्ने दस्तुर लिई धारा जडान गरिदिनुहुन अनुरोध गर्दछु।`],
      en: [`I need a drinking water connection at my house at ${live(v).en}.`, `${PLEASE.en} I kindly request you to make the connection as per the rules, on payment of the fee.`],
    }), attached: { ne: `${ID.ne}\nजग्गाधनी प्रमाणपुर्जाको प्रतिलिपि`, en: `${ID.en}\nCopy of the land ownership certificate` },
  },
  {
    id: 'certificate', label: { en: 'School or college certificate', ne: 'विद्यालय वा कलेजको प्रमाणपत्र' }, fields: ['office', 'place', 'item', 'level', 'year'],
    choices: { item: [{ en: 'character certificate', ne: 'चारित्रिक प्रमाणपत्र' }, { en: 'transfer certificate', ne: 'स्थानान्तरण प्रमाणपत्र' }, { en: 'transcript', ne: 'लब्धाङ्कपत्र' }] },
    to: (v) => ({ ne: ['श्रीमान् प्रमुखज्यू,', `${v('office')},`, `${v('place', 16)}।`], en: ['The Principal,', `${v('office')},`, `${v('place', 16)}.`] }),
    subject: (v) => ({ ne: `${v('item', 16)} पाऊँ।`, en: `Request for a ${v('item', 16)}` }),
    body: (v) => ({
      ne: [`उपर्युक्त विषयमा मैले यस शिक्षण संस्थामा ${v('level', 16)} मा अध्ययन गरेको र ${v('year', 8)} सालमा उक्त तह पूरा गरेको व्यहोरा अनुरोध छ।`, `आगामी अध्ययन तथा अन्य कामका लागि ${v('item', 16)} आवश्यक परेकोले सो उपलब्ध गराइदिनुहुन विनम्र अनुरोध गर्दछु।`],
      en: [`I studied ${v('level', 16)} at this institution and completed it in ${v('year', 8)}.`, `I need a ${v('item', 16)} for further study and other purposes. I kindly request you to issue it.`],
    }),
  },
  {
    id: 'job', label: { en: 'Job application', ne: 'जागिरको निवेदन' }, fields: ['post', 'office', 'place', 'education', 'experience'],
    to: (v) => ({ ne: ['श्रीमान् प्रमुखज्यू,', `${v('office')},`, `${v('place', 16)}।`], en: ['The Hiring Manager,', `${v('office')},`, `${v('place', 16)}.`] }),
    subject: (v) => ({ ne: `${v('post', 16)} पदका लागि निवेदन।`, en: `Application for the post of ${v('post', 16)}` }),
    body: (v) => ({
      ne: [`उपर्युक्त विषयमा त्यस ${v('office')} मा ${v('post', 16)} पदका लागि कर्मचारी आवश्यक भएको जानकारी पाएकोले उक्त पदका लागि यो निवेदन पेश गर्दछु।`, `मेरो शैक्षिक योग्यता ${v('education')} हो।${v('experience', 0) ? ` सम्बन्धित क्षेत्रमा ${v('experience')} को अनुभव छ।` : ''} दिइएको जिम्मेवारी इमानदारीपूर्वक पूरा गर्ने विश्वास दिलाउँदछु।`, 'व्यक्तिगत विवरण र प्रमाणपत्रका प्रतिलिपि यसैसाथ संलग्न छन्। अन्तर्वार्ताको अवसर प्रदान गरिदिनुहुन विनम्र अनुरोध गर्दछु।'],
      en: [`I have learned that ${v('office')} is looking for a ${v('post', 16)}, and I would like to apply for this post.`, `My education is ${v('education')}.${v('experience', 0) ? ` I have ${v('experience')} of experience in this field.` : ''} I will carry out my duties with honesty and care.`, 'My CV and copies of my certificates are attached. I kindly request the opportunity of an interview.'],
    }), attached: { ne: 'व्यक्तिगत विवरण (बायोडाटा)\nशैक्षिक प्रमाणपत्रका प्रतिलिपि', en: 'CV\nCopies of my certificates' },
  },
  {
    id: 'bank', label: { en: 'Bank', ne: 'बैंक' }, fields: ['office', 'place', 'item'],
    choices: { item: [{ en: 'a statement of my account', ne: 'खाताको विवरण (स्टेटमेन्ट)' }, { en: 'a new card in place of my lost ATM card', ne: 'हराएको एटीएम कार्डको सट्टा नयाँ कार्ड' }, { en: 'a new cheque book', ne: 'नयाँ चेक बुक' }, { en: 'a change of my mobile number', ne: 'मोबाइल नम्बर परिवर्तन' }, { en: 'the closing of my account', ne: 'खाता बन्द' }] },
    to: (v) => ({ ne: ['श्रीमान् शाखा प्रबन्धकज्यू,', `${v('office')},`, `${v('place', 16)}।`], en: ['The Branch Manager,', `${v('office')},`, `${v('place', 16)}.`] }),
    subject: (v) => ({ ne: `${v('item', 20)} सम्बन्धमा।`, en: `Request for ${v('item', 20)}` }),
    // The account number is never asked for. People write it on the paper by hand.
    body: (v) => ({
      ne: [`उपर्युक्त विषयमा त्यस बैंकमा मेरो खाता नं. ${'.'.repeat(28)} रहेको व्यहोरा अनुरोध छ।`, `उक्त खाताका सम्बन्धमा ${v('item', 20)} आवश्यक परेकोले नियमानुसार आवश्यक प्रक्रिया पूरा गरिदिनुहुन अनुरोध गर्दछु।`],
      en: [`I hold account No. ${'.'.repeat(28)} at your bank.`, `I request ${v('item', 20)} for this account, and ask you to complete the process as per the rules.`],
    }), attached: ID,
  },
  {
    id: 'lost', label: { en: 'Something is lost', ne: 'सामान हराएको' }, fields: ['item', 'from', 'purpose', 'office', 'place'], declares: true,
    to: (v) => ({ ne: ['श्रीमान् प्रमुखज्यू,', `${v('office')},`, `${v('place', 16)}।`], en: ['The Officer in Charge,', `${v('office')},`, `${v('place', 16)}.`] }),
    subject: (v) => ({ ne: `${v('item', 16)} हराएको सम्बन्धमा।`, en: `Loss of ${v('item', 16)}` }),
    body: (v) => ({
      ne: [`उपर्युक्त विषयमा मेरो ${v('item', 16)} मिति ${v('from', 14)} मा हराएको र खोजतलास गर्दा फेला नपरेको व्यहोरा अनुरोध छ।`, `${v('purpose')} प्रयोजनका लागि हराएको व्यहोराको कागज आवश्यक परेकोले नियमानुसार उपलब्ध गराइदिनुहुन अनुरोध गर्दछु।`],
      en: [`My ${v('item', 16)} was lost on ${v('from', 14)}. I have searched for it and could not find it.`, `I need a document that records this loss for ${v('purpose')}. I kindly request you to issue it as per the rules.`],
    }), attached: ID,
  },
  {
    id: 'complaint', label: { en: 'Problem in the area', ne: 'टोलको समस्या' }, fields: ['item', 'place', 'since'],
    choices: { item: [{ en: 'the damaged road', ne: 'बिग्रिएको बाटो' }, { en: 'the blocked drain', ne: 'थुनिएको ढल' }, { en: 'the uncollected waste', ne: 'नउठाइएको फोहोर' }, { en: 'the broken street lights', ne: 'बिग्रिएको सडक बत्ती' }, { en: 'the irregular water supply', ne: 'अनियमित खानेपानी' }] },
    to: wardOffice, subject: (v) => ({ ne: `${v('item', 16)} सम्बन्धमा।`, en: `About ${v('item', 16)}` }),
    body: (v) => ({
      ne: [`उपर्युक्त विषयमा यस वडाको ${v('place', 16)} मा ${v('since', 14)} देखि ${v('item', 16)} का कारण स्थानीय बासिन्दालाई दैनिक जीवनमा कठिनाइ भइरहेको व्यहोरा अनुरोध छ।`, 'यस समस्याको स्थलगत निरीक्षण गरी यथाशीघ्र समाधान गरिदिनुहुन अनुरोध गर्दछु।'],
      en: [`People living at ${v('place', 16)} in this ward have had difficulty every day since ${v('since', 14)}, because of ${v('item', 16)}.`, 'I kindly request you to inspect the place and solve the problem as soon as possible.'],
    }),
  },
  {
    id: 'general', label: { en: 'Something else', ne: 'अरू विषय' }, fields: ['office', 'place', 'subject', 'body'],
    to: (v) => ({ ne: ['श्रीमान् प्रमुखज्यू,', `${v('office')},`, `${v('place', 16)}।`], en: ['The Head,', `${v('office')},`, `${v('place', 16)}.`] }),
    subject: (v) => ({ ne: `${v('subject')} सम्बन्धमा।`, en: v('subject') }),
    body: (v) => ({ ne: [`उपर्युक्त विषयमा ${v('body', 160)}`, 'आवश्यक कारबाही गरिदिनुहुन विनम्र अनुरोध गर्दछु।'], en: [v('body', 160), 'I kindly request you to take the necessary action.'] }),
  },
];

/** Who the person is. Asked for in every letter. */
export const PERSON: Field[] = ['name', 'phone', 'palika', 'ward', 'district'];
const digits = (text: string) => text.replace(/\d/g, (d) => String.fromCharCode(0x0966 + Number(d)));

export function compose(kind: Kind, filled: Filled, lang: Lang, date: string): Letter {
  const v: Value = (field, dots = 28) => (filled[field]?.trim().replace(/[।.]+$/, field === 'body' ? '$&' : '') || '.'.repeat(dots)), all = (text: string) => (lang === 'ne' ? digits(text) : text);
  const attached = (filled.attached ?? kind.attached?.[lang] ?? '').split('\n').map((l) => l.trim()).filter(Boolean);
  const body = kind.body(v)[lang];
  if (kind.declares) body.push(lang === 'ne' ? 'माथि लेखिएको व्यहोरा ठीक साँचो हो। झुट्टा ठहरे कानुनबमोजिम सहुँला बुझाउँला।' : 'What is written above is true. If it proves false, I will accept the consequences under the law.');
  return {
    date: all(lang === 'ne' ? `मिति: ${date}` : `Date: ${date}`), to: kind.to(v)[lang].map(all), subject: all(`${lang === 'ne' ? 'विषय' : 'Subject'}: ${kind.subject(v)[lang]}`),
    greeting: lang === 'ne' ? 'महोदय,' : 'Dear Sir or Madam,', body: body.map(all), attached: attached.map(all),
    sign: (lang === 'ne' ? ['निवेदक', `दस्तखत: ${'.'.repeat(24)}`, `नाम: ${v('name', 24)}`, `ठेगाना: ${v('palika', 14)}-${v('ward', 4)}, ${v('district', 10)}`, `सम्पर्क नं.: ${v('phone', 18)}`]
      : ['Yours faithfully,', `Signature: ${'.'.repeat(24)}`, `Name: ${v('name', 24)}`, `Address: ${v('palika', 14)}-${v('ward', 4)}, ${v('district', 10)}`, `Phone: ${v('phone', 18)}`]).map(all),
  };
}
/** The letter as plain text, for copying. */
export const plain = (l: Letter, lang: Lang) => [l.date, '', ...l.to, '', l.subject, '', l.greeting, '', ...l.body.flatMap((p) => [p, '']), ...l.sign, ...(l.attached.length ? ['', lang === 'ne' ? 'संलग्न कागजात:' : 'Attached:', ...l.attached.map((a, i) => `${lang === 'ne' ? digits(String(i + 1)) : i + 1}. ${a}`)] : [])].join('\n');
export const numbered = (i: number, lang: Lang) => (lang === 'ne' ? digits(String(i + 1)) : String(i + 1));
