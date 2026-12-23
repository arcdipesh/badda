import { describe, expect, it } from 'vitest';
import { DISTRICTS, OLD, PALIKAS, TODAY, address, findNow, findOld, insideNow, oldDistrict, oldName, sound, sounds, spans } from '../tools/address/places';
import { claimAddress, readAddress } from '../tools/address/read';
import { readLetter } from '../tools/letter/read';

/** What Badda finds for a sentence, when there is one certain answer. */
function answer(said: string): string[] {
  const a = readAddress(said), { hits, close } = findOld(a.words, a.town);
  if (close || hits.length !== 1) return [];
  return (hits[0]!.wards.get(a.ward!) ?? []).map((n) => address(n, 'en'));
}
describe('from an old address to the one of today', () => {
  it.each([
    ['imadol 5 hal ko thegana', 'Mahalaxmi Municipality-2, Lalitpur'], ['Imadol gabisa wada no 5 aile kun palika ma parcha', 'Mahalaxmi Municipality-2, Lalitpur'], ['साविक इमाडोल गाविस वडा नं ५', 'Mahalaxmi Municipality-2, Lalitpur'], ['purano thegana Imadol-5, Lalitpur', 'Mahalaxmi Municipality-2, Lalitpur'],
    // The municipality itself says that the old Lubhu is its ward 8.
    ['purano thegana lubhu 3 lalitpur', 'Mahalaxmi Municipality-8, Lalitpur'],
    ['chainpur chitwan vdc 4', 'Khairahani Municipality-2, Chitwan'], ['barpak gabisa 6', 'Barpak Sulikot Rural Municipality-2, Gorkha'], ['new address of Handikhola VDC ward 7 Makwanpur', 'Manahari Rural Municipality-4, Makwanpur'],
    ['chainpur nagarpalika 4 purano thegana sankhuwasabha', 'Chainpur Municipality-2, Sankhuwasabha'], ['biratnagar 12 purano wada', 'Biratnagar Metropolitan City-9, Morang'], ['bajhang chainpur 8 naya thegana', 'Jayaprithvi Municipality-11, Bajhang'],
  ])('%s', (said, now) => { expect(claimAddress(said)).toBeGreaterThan(0.85); expect(answer(said)).toEqual([now]); });
  it('never picks one of several places, or a place that only sounds close', () => {
    expect(findOld(['chainpur']).hits.length).toBeGreaterThan(3);
    expect(findOld(['chainpur']).close).toBe(false);
    for (const [word, name] of [['syafrubensi', 'Syaphru'], ['thimi', 'Madhyapur Thimi'], ['imadoll', 'Imadol']] as const) { const f = findOld([word]); if (word !== 'imadoll') expect(f.close).toBe(true); expect(f.hits.some((o) => o.names.some((n) => sound(n) === sound(name)))).toBe(true); }
    expect(findOld(['zzzzqqq']).hits).toEqual([]);
  });
  it('knows a place in both scripts and many spellings', () => {
    for (const [a, b] of [['शिवपुरी', 'Shivapuri'], ['Siwapuri', 'Shivapuri'], ['लुभु', 'Lubhu'], ['बारपाक', 'Barpak'], ['रामनगर', 'Ramnagar'], ['सगरमाथा', 'Sagarmatha'], ['धुलिखेल', 'Dhulikhel'], ['विराटनगर', 'Biratnagar']] as const) expect(sounds(a), a).toContain(sound(b));
  });
  it('says Nepali names both ways', () => { for (const [a, b] of [['रामपुर', 'Rampur'], ['बारपाक', 'Barpak'], ['सीतापाइला', 'Sitapaila'], ['चपली भद्रकाली', 'Chapali Bhadrakali']] as const) expect(findOld(a.split(' ')).hits.map((o) => o.id).sort(), a).toEqual(expect.arrayContaining(findOld(b.split(' ')).hits.map((o) => o.id).sort())); });
  it('looks back from a ward of today', () => {
    const now = findNow(readAddress('mahalaxmi lalitpur 4 pahila kun gabisa').words).hits;
    expect(now).toHaveLength(1);
    expect(insideNow(now[0]!, 4).map((r) => `${oldName(r.old, 'en')} ${spans(r.wards, 'en')}`)).toEqual(['Imadol VDC 7–9', 'Mahalaxmi Municipality 15, 19']);
  });
  it.each(['photo resize 300 kb', 'aaja kati gate ho', 'basobas sifaris ko nibedan', 'email address bana', 'what is my ip address', 'ward office kaha cha', '5 ropani kati aana', 'naya photo', 'purano photo lai naya banau', 'old song', 'citizenship address change nibedan', 'nagarpalika ko website https://x.gov.np'])('leaves to others: %s', (said) => expect(claimAddress(said)).toBe(0));
  it('reads the ward and not the year', () => { expect(readAddress('2045 sal ko imadol gabisa ward 5').ward).toBe(5); expect(readAddress('वडा नं. १२').ward).toBe(12); expect(readAddress('imadol gabisa').ward).toBeUndefined(); });
  it('hands both addresses to the letter', () => {
    const n = OLD.find((o) => o.names[0] === 'Imadol')!;
    const read = readLetter(`ठेगाना प्रमाणितको निवेदन: साविक ${oldName(n, 'ne')} वडा नं. 5, ${oldDistrict(n, 'ne')} हाल महालक्ष्मी नगरपालिका, वडा नं. 2, ललितपुर`, new Date());
    expect(read).toMatchObject({ kind: 'address', filled: { old: 'Imadol गाविस वडा नं. 5, ललितपुर', palika: 'महालक्ष्मी नगरपालिका', ward: '2', district: 'ललितपुर' } });
  });
});

describe('the lists', () => {
  it('have today’s 753 palikas and 6,743 wards in 77 districts', () => {
    expect(PALIKAS).toHaveLength(753);
    expect(PALIKAS.reduce((n, p) => n + p.wards, 0)).toBe(6743);
    expect([TODAY.length, DISTRICTS.length]).toEqual([77, 75]);
    expect([0, 1, 2, 3].map((t) => PALIKAS.filter((p) => p.type === t).length)).toEqual([460, 276, 11, 6]);
    for (const p of PALIKAS) { expect(p.ne).toMatch(/^[\u0900-\u097f .-]+$/); expect(p.en).toMatch(/^[A-Z][A-Za-z .-]+$/); }
  });
  it('never send anyone to a ward that is not there', () => {
    const reached = new Set<number>(), wards = new Set<string>();
    for (const o of OLD) {
      expect(o.names[0]).toBeTruthy();
      for (const [w, now] of o.wards) { expect(w).toBeGreaterThan(0); for (const n of now) { expect(n.ward).toBeLessThanOrEqual(PALIKAS[n.palika]!.wards); reached.add(n.palika); if (n.ward) wards.add(`${n.palika}.${n.ward}`); } }
    }
    expect(reached.size).toBe(753);
    // The rest belongs to the palikas whose wards were numbered again.
    expect(wards.size).toBeGreaterThan(6600);
  });
  it('keep old places in their own district', () => {
    const same = (o: (typeof OLD)[number], palika: number) => TODAY[PALIKAS[palika]!.district]![0].split(' ')[0] === DISTRICTS[o.district]![0].split(' ')[0];
    const moved = OLD.filter((o) => [...o.wards.values()].flat().some((n) => !same(o, n.palika)));
    expect(moved.map((o) => o.names[0])).toEqual([]);
  });
  it('carry the names of today', () => {
    const now = (was: string) => PALIKAS.find((p) => p.was === was)?.ne;
    expect([now('Parbatikunda'), now('Dalome'), now('Gangadev'), now('Pokhara Lekhnath')]).toEqual(['आमाछोदिङमो', 'लो-घेकर दामोदरकुण्ड', 'सुकिदह', 'पोखरा']);
  });
});
