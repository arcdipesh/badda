import { describe, expect, it } from 'vitest';
import { asksAddress, checkAddress, claimService, topic } from '../tools/services/read';
import { DISTRICTS, districtIn } from '../tools/services/districts';
import { SERVICES, age } from '../tools/services/services';

describe('which service', () => {
  it.each([
    ['driving licence kasari banaune', 'licence'], ['passport renew garnu cha', 'passport'], ['PAN card kaha banaune', 'pan'], ['nagarikta ko lagi k k chahincha', 'citizenship'], ['nagarikta harayo ke garne', 'citizenship-copy'],
    ['rastriya parichaya patra', 'nid'], ['police report online', 'police'], ['lok sewa kharidar syllabus', 'loksewa'], ['लाइसेन्सको फारम', 'licence'], ['shram swikriti renew', 'labour'], ['study abroad NOC', 'noc'], ['merokitta', 'land'], ['voter list ma naam', 'voter'], ['janma darta kaha garne', 'birth'], ['ward office ko kaam', 'ward'], ['bihe darta garna k chahincha', 'marriage'], ['basai sarai garna', 'migration'], ['mrityu darta', 'death'], ['naksha pass garna', 'naksa'], ['ghar jagga kar', 'house-tax'], ['malpot bata naksa print', 'land'], ['bijuli ko naya meter', 'electricity'], ['lisence trial', 'licence'], ['kaski ko CDO office', 'dao'], ['जन्म दर्ता', 'birth'], ['बसाइँ सराइ', 'migration'], ['nagarikta harayo jilla prashasan', 'citizenship-copy'],
  ])('%s', (said, id) => { expect(topic(said)).toBe(id); expect(claimService(said)).toBeGreaterThan(0.6); });
  it.each(['passport size photo', 'nagarikta scan gara', 'license pdf merge', 'nagarikta sifaris ko nibedan', 'ram ko company ma 5000 ko 13%', 'panch din pachi', 'land ko 5 ropani', 'pan ma tel hala', 'bihe ko bida', 'bijuli meter ko nibedan', 'divorce rate data'])('leaves to others: %s', (said) => expect(claimService(said)).toBe(0));
  it('knows every service it sends people to', () => { for (const s of ['passport', 'licence', 'nid', 'citizenship', 'citizenship-copy', 'pan', 'police', 'attestation', 'labour', 'noc', 'loksewa', 'land', 'company', 'voter', 'ward', 'nagarik', 'complaint']) expect(SERVICES.filter((x) => x.id === s)).toHaveLength(1); });
});

describe('is this address the government’s?', () => {
  it.each([
    ['is https://opcr.nepalpolice.gov.np official', 'opcr.nepalpolice.gov.np', true], ['yo sarkari ho? psc.gov.np/notice', 'psc.gov.np', true], ['HTTPS://NEPALPASSPORT.GOV.NP/en real?', 'nepalpassport.gov.np', true],
    // What cheats do.
    ['yo asli ho? https://nepalpolice.gov.np.report-online.com/apply', 'nepalpolice.gov.np.report-online.com', false], ['safe? https://nepal.gov.np@bad.com/x', 'bad.com', false], ['official? https://bad.com/nepal.gov.np', 'bad.com', false], ['fake? https://bad.com?x=.gov.np', 'bad.com', false],
    ['fake? nepal.gov.np@bad.com', 'bad.com', false], ['fake? https://nepal.gov.np\\@bad.com', 'nepal.gov.np', true], ['fake? https://bad.com\\.gov.np', 'bad.com', false], ['is "https://bad.com#.gov.np" real?', 'bad.com', false], ['(psc.gov.np) official?', 'psc.gov.np', true],
    ['fake? https://policereportonline-np.pages.dev', 'policereportonline-np.pages.dev', false], ['real? https://mygov.np', 'mygov.np', false], ['real? https://nepal-gov.np', 'nepal-gov.np', false], ['real? https://xgov.np', 'xgov.np', false], ['real? https://nepal.gov.np.', 'nepal.gov.np', true],
  ])('%s', (said, host, official) => { expect(asksAddress(said)).toBe(true); expect(checkAddress(said)).toEqual({ host, official }); });
  it('does not take letters that only look Latin', () => expect(checkAddress('official? https://nepal.gоv.np')!.official).toBe(false));
});

describe('the entries', () => {
  it.each(SERVICES.map((s) => [s.id, s] as const))('%s is complete', (_, s) => {
    const links = [...s.links, ...(s.provinces ?? [])];
    // Badda sends people to government names only.
    for (const l of links) { expect(new URL(l.url).protocol).toBe('https:'); expect(checkAddress(l.url)).toMatchObject({ official: true }); }
    expect(new Set(links.map((l) => l.url)).size).toBe(links.length);
    expect(new URL(s.source.url).protocol).toBe('https:');
    // A list of papers comes from a government page, never from the news.
    if (s.need || (s.fee && !s.feeSource)) expect(s.source.official && checkAddress(s.source.url)!.official).toBe(true);
    if (s.feeSource) expect(checkAddress(s.feeSource.url)!.official).toBe(true);
    expect(s.checked).toMatch(/^20\d\d-\d\d-\d\d$/);
    for (const text of [s.label, s.office, s.how, s.note, ...(s.need ?? []), ...links.map((l) => l.label)]) if (text) expect(text.ne).toMatch(/[\u0900-\u097f]/);
  });
  it('has all 77 district offices, and finds one in a sentence', () => {
    expect(new Set(DISTRICTS.map((d) => d.url)).size).toBe(77);
    for (const d of DISTRICTS) { expect(checkAddress(d.url)).toMatchObject({ official: true }); expect(d.name.ne).toMatch(/^[\u0900-\u097f ()]+$/); }
    expect([districtIn('kaski ko CDO office')?.name.en, districtIn('सिन्धुपाल्चोक जिल्ला प्रशासन')?.url, districtIn('dangerous')]).toEqual(['Kaski', 'https://daosindhulpalchok.moha.gov.np/', undefined]);
  });
  it('knows the electricity authority, and not its copies', () => { expect(checkAddress('https://nea.org.np/x')).toEqual({ host: 'nea.org.np', official: true, state: true }); expect(checkAddress('https://nea.org.np.pay.com')!.official).toBe(false); expect(checkAddress('https://xnea.org.np')!.official).toBe(false); });
  it('has all seven provinces for the licence', () => expect(SERVICES.find((s) => s.id === 'licence')!.provinces).toHaveLength(7));
  it('counts the days since it was compared', () => expect(age({ ...SERVICES[0]!, checked: '2026-12-23' }, new Date('2027-01-02T12:00:00+05:45'))).toBe(10));
});
