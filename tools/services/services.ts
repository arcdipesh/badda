/**
 * Government services and where they really are. Rules for this file:
 * 1. An address goes in only when a government page names it, or, if none could be read, when serious news does. `source` says which.
 * 2. Papers and fees go in only from a government page. Otherwise the list stays empty and Badda says to ask there.
 * 3. `checked` is the day someone last compared the entry with its source. After `STALE` days Badda warns that it may be old.
 */
import type { Localized } from '@badda/core';

export interface Link { label: Localized; url: string }
export interface Service {
  id: string;
  label: Localized;
  office: Localized;
  /** What to do, in one or two sentences. */
  how: Localized;
  links: Link[];
  /** One address for each province. */
  provinces?: Link[];
  need?: Localized[];
  fee?: Localized;
  /** What people should know before they go. */
  note?: Localized;
  /** Something Badda can do for it, as a ready sentence. */
  next?: { label: Localized; say: string }[];
  source: { name: Localized; url: string; official: boolean };
  checked: string;
}
export const STALE = 180;

const SITE: Localized = { en: 'Official site', ne: 'आधिकारिक साइट' }, APPLY: Localized = { en: 'Apply online', ne: 'अनलाइन फारम' }, DAY = '2026-12-23';
const NIBEDAN = (say: string) => [{ label: { en: 'Write the nibedan', ne: 'निवेदन लेख' }, say }];
const NUWAKOT = { name: { en: 'Citizen charter, District Administration Office Nuwakot, 30 Asar 2083', ne: 'नागरिक वडापत्र, जिल्ला प्रशासन कार्यालय नुवाकोट, २०८३ असार ३०' }, url: 'https://daonuwakot.moha.gov.np', official: true };

export const SERVICES: Service[] = [
  {
    id: 'passport', label: { en: 'Passport', ne: 'राहदानी' }, office: { en: 'Department of Passports, or your District Administration Office', ne: 'राहदानी विभाग, वा जिल्ला प्रशासन कार्यालय' },
    how: { en: 'Fill in the form online and choose a day. Then go there with the printed form and your original papers.', ne: 'अनलाइन फारम भरेर दिन छान। त्यसपछि छापेको फारम र सक्कल कागज लिएर त्यहाँ जाऊ।' },
    links: [{ label: APPLY, url: 'https://online.nepalpassport.gov.np/' }, { label: SITE, url: 'https://nepalpassport.gov.np/' }],
    need: [
      { en: 'The printed form, with its barcode', ne: 'बारकोड भएको छापिएको फारम' }, { en: 'Original citizenship certificate, or minor identity card', ne: 'सक्कल नागरिकता, वा नाबालक परिचयपत्र' },
      { en: 'Your old passport, if you have had one', ne: 'पुरानो राहदानी (भएमा)' }, { en: 'National identity card, or its number', ne: 'राष्ट्रिय परिचयपत्र, वा त्यसको नम्बर' }, { en: 'Receipt for the fee', ne: 'दस्तुर तिरेको रसिद' },
    ],
    note: { en: 'Under 16, a parent’s citizenship is needed too. Scans must be 300 KB or smaller each: Badda can make them smaller.', ne: '१६ वर्षमुनिकालाई अभिभावकको नागरिकता पनि चाहिन्छ। स्क्यान ३०० KB भन्दा सानो हुनुपर्छ: Badda ले सानो बनाइदिन्छ।' },
    next: [{ label: { en: 'Make a scan smaller', ne: 'स्क्यान सानो बनाऊ' }, say: 'photo compress 300 kb' }],
    source: { name: { en: 'Department of Passports', ne: 'राहदानी विभाग' }, url: 'https://nepalpassport.gov.np/en/process/process-23', official: true }, checked: DAY,
  },
  {
    id: 'licence', label: { en: 'Driving licence', ne: 'सवारी चालक अनुमतिपत्र' }, office: { en: 'Transport office of your province', ne: 'आफ्नो प्रदेशको यातायात कार्यालय' },
    how: { en: 'New licences, renewals and payment are online since July 2026, with one site for each province. Choose yours.', ne: 'नयाँ लाइसेन्स, नवीकरण र भुक्तानी २०८३ साउनदेखि अनलाइन छ, प्रदेशैपिच्छे एउटा साइट। आफ्नो प्रदेश छान।' },
    links: [{ label: { en: 'Department of Transport Management', ne: 'यातायात व्यवस्था विभाग' }, url: 'https://dotm.gov.np/' }],
    provinces: [
      { label: { en: 'Koshi', ne: 'कोशी' }, url: 'https://edlvrs.koshi.gov.np/' }, { label: { en: 'Madhesh', ne: 'मधेश' }, url: 'https://edlvrs.madhesh.gov.np/' }, { label: { en: 'Bagmati', ne: 'बागमती' }, url: 'https://edlvrs.bagamati.gov.np/' },
      { label: { en: 'Gandaki', ne: 'गण्डकी' }, url: 'https://edlvrs.gandaki.gov.np/' }, { label: { en: 'Lumbini', ne: 'लुम्बिनी' }, url: 'https://edlvrs.lumbini.gov.np/' }, { label: { en: 'Karnali', ne: 'कर्णाली' }, url: 'https://edlvrs.karnali.gov.np/' },
      { label: { en: 'Sudurpashchim', ne: 'सुदूरपश्चिम' }, url: 'https://edlvrs.sudurpashchim.gov.np/' },
    ],
    note: { en: 'Many guides still name the older address, applydl.dotm.gov.np.', ne: 'धेरै ठाउँमा अझै पुरानो ठेगाना applydl.dotm.gov.np लेखिएको छ।' },
    source: { name: { en: 'News report of the department’s notice, July 2026', ne: 'विभागको सूचनाबारे समाचार, २०८३ साउन' }, url: 'https://www.nepaldrives.com/driving-licence-services-go-digital-with-online-applications-renewals-and-payments', official: false }, checked: DAY,
  },
  {
    id: 'nid', label: { en: 'National identity card', ne: 'राष्ट्रिय परिचयपत्र' }, office: { en: 'District or Area Administration Office', ne: 'जिल्ला वा इलाका प्रशासन कार्यालय' },
    how: { en: 'Fill in the form online, print it, and go yourself to give your photo and fingerprints. An SMS tells you when the card is ready.', ne: 'अनलाइन फारम भरेर छाप, अनि फोटो र औँठाछाप दिन आफैँ जाऊ। कार्ड तयार भएपछि SMS आउँछ।' },
    links: [{ label: APPLY, url: 'https://enrollment.donidcr.gov.np/PreEnrollment/' }, { label: { en: 'Download your electronic card', ne: 'विद्युतीय कार्ड डाउनलोड' }, url: 'https://citizenportal.donidcr.gov.np/' }],
    need: [
      { en: 'Original citizenship certificate', ne: 'सक्कल नागरिकता' }, { en: 'The printed form (not if your citizenship is from Baisakh 2083 or later)', ne: 'छापिएको फारम (२०८३ वैशाखपछि नागरिकता लिएकालाई चाहिँदैन)' },
      { en: 'Migration certificate, if you have moved since', ne: 'बसाइसराइ प्रमाणपत्र (सरेको भए)' }, { en: 'Marriage registration, if your husband or wife is not on your citizenship', ne: 'विवाह दर्ता (नागरिकतामा पति वा पत्नीको नाम नभए)' },
    ],
    note: { en: 'For Nepali citizens aged 16 or older.', ne: '१६ वर्ष पुगेका नेपाली नागरिकका लागि।' },
    source: { name: { en: 'District Administration Office Kaski', ne: 'जिल्ला प्रशासन कार्यालय कास्की' }, url: 'https://daokaski.moha.gov.np/assets/8/faq_nin.pdf/file', official: true }, checked: DAY,
  },
  {
    id: 'citizenship', label: { en: 'Citizenship', ne: 'नागरिकता' }, office: { en: 'District or Area Administration Office, after your ward office', ne: 'वडा कार्यालयपछि, जिल्ला वा इलाका प्रशासन कार्यालय' },
    how: { en: 'Get the form recommended at your ward office first. Then go yourself to the administration office, with someone who can identify you.', ne: 'पहिला वडा कार्यालयबाट फारममा सिफारिस लेऊ। त्यसपछि सनाखत गर्ने मान्छेसहित आफैँ प्रशासन कार्यालय जाऊ।' },
    links: [{ label: { en: 'Ministry of Home Affairs', ne: 'गृह मन्त्रालय' }, url: 'https://moha.gov.np/' }],
    need: [
      { en: 'The form, recommended by the ward chairperson', ne: 'वडा अध्यक्षको सिफारिस भएको फारम' }, { en: 'Father’s and mother’s citizenship, original and copy', ne: 'बाबु र आमाको नागरिकता, सक्कल र प्रतिलिपि' }, { en: 'Parents’ marriage registration', ne: 'बाबुआमाको विवाह दर्ता' },
      { en: 'Your birth registration, original and copy', ne: 'जन्मदर्ता, सक्कल र प्रतिलिपि' }, { en: 'SEE marksheet and character certificate, if passed', ne: 'एसईई उत्तीर्ण भए लब्धाङ्कपत्र र चारित्रिक प्रमाणपत्र' }, { en: 'Two recent passport size photos', ne: 'हालै खिचेको पासपोर्ट साइजको फोटो २ प्रति' },
    ],
    note: { en: 'This is the list of one district, for citizenship by descent through the father. Other offices and cases can ask for other papers.', ne: 'यो एउटा जिल्लाको, बाबुको नाताबाट वंशजको नागरिकताको सूची हो। अरू कार्यालय वा अवस्थामा अरू कागज लाग्न सक्छ।' },
    next: NIBEDAN('nagarikta sifaris ko nibedan'), source: NUWAKOT, checked: DAY,
  },
  {
    id: 'citizenship-copy', label: { en: 'Copy of citizenship', ne: 'नागरिकताको प्रतिलिपि' }, office: { en: 'The administration office that issued it', ne: 'नागरिकता जारी गरेको प्रशासन कार्यालय' },
    how: { en: 'For a lost or torn certificate. Take an application recommended by your ward office.', ne: 'हराएको वा च्यातिएको भए। वडा कार्यालयको सिफारिससहितको निवेदन लिएर जाऊ।' },
    links: [{ label: { en: 'Ministry of Home Affairs', ne: 'गृह मन्त्रालय' }, url: 'https://moha.gov.np/' }],
    need: [
      { en: 'Application recommended by the ward chairperson', ne: 'वडा अध्यक्षको सिफारिससहितको निवेदन' }, { en: 'Number and date of the old certificate', ne: 'पुरानो नागरिकताको नम्बर र जारी मिति' }, { en: 'Two recent passport size photos', ne: 'हालै खिचेको पासपोर्ट साइजको फोटो २ प्रति' },
      { en: 'Migration certificate, if you have moved', ne: 'बसाइसराइ प्रमाणपत्र (सरेको भए)' }, { en: 'For married women: husband’s citizenship and the marriage certificate', ne: 'विवाहित महिलाको हकमा: पतिको नागरिकता र विवाह दर्ता' },
    ],
    note: { en: 'This is the list of one district. Other offices can ask for other papers.', ne: 'यो एउटा जिल्लाको सूची हो। अरू कार्यालयले अरू कागज माग्न सक्छन्।' },
    next: NIBEDAN('nagarikta harayo, pratilipi ko nibedan'), source: NUWAKOT, checked: DAY,
  },
  {
    id: 'pan', label: { en: 'PAN and tax', ne: 'प्यान र कर' }, office: { en: 'Inland Revenue Department', ne: 'आन्तरिक राजस्व विभाग' },
    how: { en: 'Open the site, choose “Taxpayer Portal”, then “Registration (PAN, VAT, Excise)”. Keep the submission number, and take the printed form to the tax office.', ne: 'साइट खोलेर “Taxpayer Portal”, त्यसपछि “Registration (PAN, VAT, Excise)” छान। सब्मिसन नम्बर जोगाऊ, र छापेको फारम कर कार्यालय लैजाऊ।' },
    links: [{ label: SITE, url: 'https://ird.gov.np/' }],
    source: { name: { en: 'Inland Revenue Department, guide to personal PAN', ne: 'आन्तरिक राजस्व विभाग, व्यक्तिगत प्यान निर्देशिका' }, url: 'https://www.ird.gov.np/public/pdf/1850228776.pdf', official: true }, checked: DAY,
  },
  {
    id: 'police', label: { en: 'Police report', ne: 'प्रहरी प्रतिवेदन' }, office: { en: 'Nepal Police', ne: 'नेपाल प्रहरी' },
    how: { en: 'Police clearance reports are applied for online, at the address below. The Nagarik App has it as well.', ne: 'प्रहरी चालचलन प्रमाणपत्रको निवेदन तलको ठेगानामा अनलाइन दिइन्छ। नागरिक एपमा पनि छ।' },
    links: [{ label: APPLY, url: 'https://opcr.nepalpolice.gov.np/' }],
    note: { en: 'Careful: several other sites call themselves “police report online”. They are not the police. Look for nepalpolice.gov.np.', ne: 'होसियार: “police report online” भन्ने अरू साइट प्रहरीका होइनन्। nepalpolice.gov.np नै हेर।' },
    source: { name: { en: 'The Himalayan Times and other reports', ne: 'द हिमालयन टाइम्स र अन्य समाचार' }, url: 'https://thehimalayantimes.com/nepal/over-526000-receive-police-clearance-certificates-this-fiscal-year', official: false }, checked: DAY,
  },
  {
    id: 'attestation', label: { en: 'Attestation for use abroad', ne: 'विदेशका लागि कागज प्रमाणीकरण' }, office: { en: 'Department of Consular Services, Tripureshwar', ne: 'कन्सुलर सेवा विभाग, त्रिपुरेश्वर' },
    how: { en: 'Apply online and wait for the approval. Then pay, choose a time, and go there with the originals.', ne: 'अनलाइन निवेदन देऊ र स्वीकृति पर्ख। त्यसपछि दस्तुर तिरेर समय छान, र सक्कल लिएर जाऊ।' },
    links: [{ label: APPLY, url: 'https://doc.nepalconsular.gov.np/' }, { label: SITE, url: 'https://nepalconsular.gov.np/' }],
    note: { en: 'The online system is new, from August 2026. Older guides describe another way.', ne: 'यो अनलाइन प्रणाली २०८३ भदौदेखिको नयाँ हो। पुराना निर्देशिकामा अर्कै तरिका छ।' },
    source: { name: { en: 'The Kathmandu Post, August 2026; address from a notary’s guide', ne: 'द काठमाडौँ पोस्ट, २०८३ साउन; ठेगाना नोटरीको निर्देशिकाबाट' }, url: 'https://kathmandupost.com/national/2026/08/06/nepal-launches-online-consular-attestation-system-service-to-begin-from-august-17', official: false }, checked: DAY,
  },
  {
    id: 'labour', label: { en: 'Labour permit', ne: 'श्रम स्वीकृति' }, office: { en: 'Department of Foreign Employment', ne: 'वैदेशिक रोजगार विभाग' },
    how: { en: 'Make an account with your passport number and apply there, for a new permit or to go back to work.', ne: 'राहदानी नम्बरले खाता खोलेर त्यहीँ निवेदन देऊ, नयाँ स्वीकृति होस् वा पुनः स्वीकृति।' },
    links: [{ label: APPLY, url: 'https://feims.dofe.gov.np/' }, { label: SITE, url: 'https://dofe.gov.np/' }],
    source: { name: { en: 'Department of Foreign Employment, user manual', ne: 'वैदेशिक रोजगार विभाग, प्रयोगकर्ता निर्देशिका' }, url: 'https://dofe.gov.np/Modules/News/Document/OriginalDocument/Manual%20for%20Creating%20Individual%20User%20Profile.pdf', official: true }, checked: DAY,
  },
  {
    id: 'noc', label: { en: 'NOC to study abroad', ne: 'विदेश अध्ययन अनुमति (NOC)' }, office: { en: 'Ministry of Education, Science and Technology', ne: 'शिक्षा, विज्ञान तथा प्रविधि मन्त्रालय' },
    how: { en: 'The whole process is online. You print the certificate yourself.', ne: 'पूरै प्रक्रिया अनलाइन छ। प्रमाणपत्र आफैँ छाप्न मिल्छ।' },
    links: [{ label: APPLY, url: 'https://noc.moest.gov.np/' }],
    source: { name: { en: 'Republica, April 2026', ne: 'रिपब्लिका, २०८३ वैशाख' }, url: 'https://myrepublica.nagariknetwork.com/news/students-can-now-obtain-noc-from-home-38-49.html', official: false }, checked: DAY,
  },
  {
    id: 'loksewa', label: { en: 'Lok Sewa', ne: 'लोक सेवा' }, office: { en: 'Public Service Commission', ne: 'लोक सेवा आयोग' },
    how: { en: 'Notices, syllabuses and results are on the Commission’s site. You apply for a post on a second address.', ne: 'विज्ञापन, पाठ्यक्रम र नतिजा आयोगको साइटमा हुन्छन्। दरखास्त अर्को ठेगानामा दिइन्छ।' },
    links: [{ label: { en: 'Notices and syllabuses', ne: 'सूचना र पाठ्यक्रम' }, url: 'https://psc.gov.np/' }, { label: { en: 'Apply for a post', ne: 'दरखास्त देऊ' }, url: 'https://psconline1.psc.gov.np/' }],
    next: [{ label: { en: 'Practise with Badda', ne: 'Badda सँग अभ्यास गर' }, say: 'lok sewa ko tayari' }],
    note: { en: 'Provinces have their own commissions, with their own sites.', ne: 'प्रदेशका आफ्नै लोक सेवा आयोग र आफ्नै साइट छन्।' },
    source: { name: { en: 'Bulletin of the Commission, 27 Saun 2083', ne: 'आयोगको सूचनापत्र, २०८३ साउन २७' }, url: 'https://psc.gov.np/site_uploads/files/2083-4-27--2076634938.pdf', official: true }, checked: DAY,
  },
  {
    id: 'land', label: { en: 'Land map and records', ne: 'जग्गाको नक्सा र विवरण' }, office: { en: 'Survey Department and your survey office', ne: 'नापी विभाग र सम्बन्धित नापी कार्यालय' },
    how: { en: 'The government’s own service, MeroKitta, gives prints of the plot map, field book and plot register. You need scans of your citizenship and land ownership certificate.', ne: 'सरकारकै सेवा “मेरोकित्ता” बाट कित्ताको नक्सा, फिल्डबुक र प्लट रजिस्टर पाइन्छ। नागरिकता र लालपुर्जाको स्क्यान चाहिन्छ।' },
    links: [{ label: { en: 'MeroKitta', ne: 'मेरोकित्ता' }, url: 'https://merokitta.dos.gov.np/' }],
    source: { name: { en: 'Survey Department staff, Journal on Geoinformatics', ne: 'नापी विभागका कर्मचारी, Journal on Geoinformatics' }, url: 'https://nepjol.info/index.php/NJG/article/view/50881', official: true }, checked: DAY,
  },
  {
    id: 'company', label: { en: 'Register a company', ne: 'कम्पनी दर्ता' }, office: { en: 'Office of the Company Registrar', ne: 'कम्पनी रजिस्ट्रारको कार्यालय' },
    how: { en: 'Make an account, reserve the name, then send in the papers, all on one site.', ne: 'एउटै साइटमा खाता खोलेर नाम सुरक्षित गर, अनि कागजात पठाऊ।' },
    links: [{ label: APPLY, url: 'https://camis.ocr.gov.np/' }, { label: SITE, url: 'https://ocr.gov.np/' }],
    source: { name: { en: 'Office of the Company Registrar, guide to registration', ne: 'कम्पनी रजिस्ट्रारको कार्यालय, दर्ता निर्देशिका' }, url: 'https://camis.ocr.gov.np/assets/NewRegistrationV2-c0bf408a.pdf', official: true }, checked: DAY,
  },
  {
    id: 'voter', label: { en: 'Voter list', ne: 'मतदाता नामावली' }, office: { en: 'Election Commission, and any election office', ne: 'निर्वाचन आयोग र नजिकको निर्वाचन कार्यालय' },
    how: { en: 'Start a registration or a correction online. Ask the Commission whether registration is open at the moment.', ne: 'नयाँ दर्ता वा सच्याउने काम अनलाइन सुरु गर। अहिले दर्ता खुला छ कि छैन, आयोगलाई सोध।' },
    links: [{ label: APPLY, url: 'https://applyvr.election.gov.np/' }, { label: SITE, url: 'https://election.gov.np/' }],
    source: { name: { en: 'ShareSansar on the Commission’s notice, 15 December 2026', ne: 'आयोगको सूचनाबारे ShareSansar, २०८३ मंसिर २९' }, url: 'https://www.sharesansar.com/newsdetail/election-commission-urges-eligible-citizens-to-register-and-update-voter-details-before-election-date-announcement-2026-12-15', official: false }, checked: DAY,
  },
  {
    id: 'ward', label: { en: 'Ward office papers', ne: 'वडा कार्यालयका सिफारिस' }, office: { en: 'Your own ward office', ne: 'आफ्नै वडा कार्यालय' },
    how: { en: 'Residence, relationship and similar recommendations come from your ward office. Take an application and your citizenship, and ask what else they need.', ne: 'बसोबास, नाता प्रमाणित जस्ता सिफारिस आफ्नै वडा कार्यालयबाट पाइन्छ। निवेदन र नागरिकता लिएर जाऊ, अरू के चाहिन्छ त्यहीँ सोध।' },
    links: [],
    next: NIBEDAN('ward office lai basobas sifaris ko nibedan'), source: NUWAKOT, checked: DAY,
  },
  {
    id: 'nagarik', label: { en: 'Nagarik App', ne: 'नागरिक एप' }, office: { en: 'Government of Nepal', ne: 'नेपाल सरकार' },
    how: { en: 'The government’s own app, for papers and services from many offices.', ne: 'धेरै कार्यालयका कागज र सेवाका लागि सरकारकै एप।' },
    links: [{ label: SITE, url: 'https://nagarikapp.gov.np/' }],
    source: { name: { en: 'Government of Nepal portal', ne: 'नेपाल सरकारको पोर्टल' }, url: 'https://nepal.gov.np/', official: true }, checked: DAY,
  },
  {
    id: 'complaint', label: { en: 'Complain to the government', ne: 'सरकारलाई गुनासो' }, office: { en: 'Hello Sarkar', ne: 'हेलो सरकार' },
    how: { en: 'Call 1111, the government’s helpline for citizens.', ne: '११११ मा फोन गर। नागरिकका लागि सरकारको सहायता नम्बर यही हो।' },
    links: [{ label: { en: 'Government of Nepal portal', ne: 'नेपाल सरकारको पोर्टल' }, url: 'https://nepal.gov.np/' }],
    next: NIBEDAN('gunaso ko nibedan'), source: { name: { en: 'Government of Nepal portal', ne: 'नेपाल सरकारको पोर्टल' }, url: 'https://nepal.gov.np/', official: true }, checked: DAY,
  },
];

/** Days since someone last compared it with its source. */
export const age = (s: Service, now: Date) => Math.floor((now.getTime() - new Date(`${s.checked}T00:00:00+05:45`).getTime()) / 864e5);
