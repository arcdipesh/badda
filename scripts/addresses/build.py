"""Makes tools/address/places.json from public tables. How and why: docs/decisions/0028-old-addresses.md

    git clone https://github.com/code-geek/nepal_data /tmp/nepal_data
    python3 scripts/addresses/build.py /tmp/nepal_data/data

Three tables say where an old ward went: one with the wards of 2011, one with those of 2014 (both by the World Bank's
Nepal office), and one that follows the first gazette of March 2017. palikas.csv has today's 753 names and how many
wards each has. A table is believed about a palika only when its wards there are exactly the wards the palika has today.
"""
import csv, json, re, sys
from collections import Counter, OrderedDict, defaultdict
from difflib import SequenceMatcher
from pathlib import Path

HERE, DATA = Path(__file__).parent, Path(sys.argv[1])
read = lambda p: list(csv.DictReader(open(p, encoding='utf-8-sig')))
PALIKAS = read(HERE / 'palikas.csv')
WARDS = {p['code']: int(p['wards']) for p in PALIKAS}
GAZETTE = {p['gazette_code']: p['code'] for p in PALIKAS if p['gazette_code']}

def key(s):
    """The same name in different spellings: Shivapuri, Siwapuri."""
    s = re.sub(r'[^a-z]', '', s.lower())
    for a, b in (('chh', 'c'), ('ch', 'c'), ('sh', 's'), ('th', 't'), ('dh', 'd'), ('bh', 'b'), ('kh', 'k'), ('gh', 'g'), ('ph', 'p'), ('jh', 'j'), ('ee', 'i'), ('oo', 'u'), ('w', 'b'), ('v', 'b'), ('y', 'i'), ('z', 'j'), ('x', 'ks'), ('f', 'p')):
        s = s.replace(a, b)
    return re.sub(r'(.)\1', r'\1', s)
like = lambda a, b: SequenceMatcher(None, key(a), key(b)).ratio()

DISTRICTS = sorted({re.sub(r' (East|West)$', '', p['district']) for p in PALIKAS})
def district(name):
    name = re.sub(r' (East|West)$', '', name.strip())
    best = max(DISTRICTS, key=lambda d: like(d, name))
    assert like(best, name) > .7, name
    return best

class Unit:
    def __init__(self, d, name, kind, name_ne=''):
        self.d, self.name, self.kind, self.ne, self.wards = d, name, kind, name_ne, defaultdict(set)
    def pairs(self): return {(w, x) for w, xs in self.wards.items() for x in xs}
def tidy(s):
    s = re.sub(r'\s+', ' ', s).strip()
    if s.isupper(): s = s.title()
    s = re.sub(r'(?<=[a-z])(?=[A-Z])|(?<=[.)])(?=[A-Za-z(])|(?<=\w)(?=\()', ' ', s)
    return re.sub(r'\s+', ' ', s[:1].upper() + s[1:])
KINDS = [(r'\s*(Sub-?Metropolitan City|U\.?M\.?N\.?P\.?)$', 's'), (r'\s*(Metropolitan City|M\.?N\.?P\.?)$', 'c'), (r'\s*Village Development Committee$', 'v'), (r'\s*(Municipality|N\.?P\.?)$', 'm')]
def unit(d, raw, name_ne='', wards=9):
    raw = raw.strip()
    for words, kind in KINDS:
        if re.search(words, raw): return Unit(d, tidy(re.sub(words, '', raw)), kind, name_ne)
    return Unit(d, tidy(raw), 'm' if wards > 9 else 'v', name_ne)

def table(rows, d, name, old, code, new, ne=None):
    rows = [r for r in rows if r[name].strip() != 'Village Development Committee']  # one place without a name; the older table has it
    out, most = OrderedDict(), defaultdict(int)
    for r in rows: most[r[d], r[name]] = max(most[r[d], r[name]], int(r[old]))
    for r in rows:
        p = code(r)
        if not p: continue
        k = (r[d], r[name]) + ((r[ne].strip(),) if ne else ())
        if k not in out: out[k] = unit(district(r[d]), r[name], re.sub(r'\s+', ' ', r[ne]).strip() if ne else '', most[r[d], r[name]])
        out[k].wards[int(r[old])].add((p, int(r[new])))
    return list(out.values())
M = DATA / 'old_wards_to_new_wards_mapping'
T = {
    '2011': table(read(M / 'old_wards_2011_to__new_wards_2018.csv'), 'District 2011', 'Old Survey Dept VDC Name 2011', 'Old Ward No. 2011', lambda r: r['CBS LU Code 2018'], 'LU Ward No. 2018'),
    '2014': table(read(M / 'old_wards_2014_to_new_wards_2018.csv'), 'District', 'VDC/Municipality Name', 'OLD_WARD_NO', lambda r: r['LU CBS Code'], 'NEW_WARD_NO'),
    '2017': table(read(DATA / 'vdc_to_gapa_napa_mapping_table.csv'), 'DISTRICT_NAME_ENGLISH', 'VDC_MUN_NAME_ENGLISH', 'OLD_WARD', lambda r: GAZETTE.get(r['GP_NP_CODE']), 'NEW_WARD', 'VDC_MUN_NAME_NEPALI'),
}
# Which table may speak about which palika.
trust = {}
for t, units in T.items():
    seen = defaultdict(set)
    for u in units:
        for _, (p, w) in u.pairs(): seen[p].add(w)
    trust[t] = {p for p, n in WARDS.items() if seen[p] == set(range(1, n + 1))}
    print(t, len(units), 'old places,', len(trust[t]), 'palikas with exactly today’s wards')
nobody = [p for p in PALIKAS if not any(p['code'] in s for s in trust.values())]
print('no table fits today’s wards:', ', '.join(f"{p['name']} ({p['district']})" for p in nobody))

def pair(left, right, same_kind):
    """The same old place in two tables: by its wards and its name. The best pairs first, each place once."""
    where = defaultdict(set)
    for j, u in enumerate(right):
        for _, (p, _w) in u.pairs(): where[u.d, p].add(j)
    found = []
    for i, u in enumerate(left):
        a = u.pairs()
        for j in {j for _, (p, _w) in a for j in where[u.d, p]}:
            v = right[j]
            if same_kind and (u.kind == 'v') != (v.kind == 'v'): continue
            b = v.pairs(); shared, name = len(a & b) / len(a | b), like(u.name, v.name)
            if (name >= .8 and shared >= .3) or (shared == 1 and name >= .4) or (name >= .92 and (u.kind == v.kind == 'v')): found.append((shared + name, i, j))
    a, b = {}, set()
    for _, i, j in sorted(found, reverse=True):
        if i not in a and j not in b: a[i] = j; b.add(j)
    return a

def short(runs):
    text, last = [], ''
    for a, b, x in runs:
        ways = []
        for way in x.split(','):
            p, n = way.split('.')
            ways.append(n if p == last else f'{p}.{n}'); last = p
        text.append(f"{a if a == b else f'{a}-{b}'}:{','.join(ways)}")
    return ';'.join(text)

groups = [{'2011': u} for u in T['2011']]
m = pair(T['2014'], T['2011'], True)
for i, u in enumerate(T['2014']):
    if i in m: groups[m[i]]['2014'] = u
    else: groups.append({'2014': u})
rest = [k for k, g in enumerate(groups) if '2014' in g]
m = pair(T['2017'], [groups[k]['2014'] for k in rest], False)
lost = []
for i, u in enumerate(T['2017']):
    if i in m: groups[rest[m[i]]]['2017'] = u
    else: lost.append(u)
print('gazette places joined', len(m), 'left out', len(lost), Counter(u.d for u in lost).most_common(8))

code = {p['code']: i for i, p in enumerate(PALIKAS)}
state, out = Counter(), []
for g in groups:
    first = g.get('2011') or g['2014']
    wards = {}
    for w in sorted({w for u in g.values() for w in u.wards if w}):
        votes, unsure = Counter(), Counter()
        for t, u in g.items():
            for p, n in u.wards.get(w, ()): (votes if p in trust[t] else unsure)[p, n] += 1
        # Two tables against one: the two. Otherwise every answer is shown, and the person asks the ward office.
        if votes: options = [x for x, n in votes.most_common() if n == max(votes.values())]
        else: options = [(p, 0) for p in OrderedDict.fromkeys(p for (p, _), _ in unsure.most_common())]
        state['several' if len(options) > 1 else 'ward not known' if options[0][1] == 0 else 'agreed by several tables' if len([1 for u in g.values() if w in u.wards]) > 1 else 'one table'] += 1
        wards[w] = ','.join(f'{code[p]}.{n}' for p, n in options)
    runs = []
    for w, x in wards.items():
        if runs and runs[-1][2] == x and runs[-1][1] == w - 1: runs[-1][1] = w
        else: runs.append([w, w, x])
    # Spellings that already sound the same to the search are left out.
    names = OrderedDict()
    for t in ('2017', '2014', '2011'):
        if t in g: names.setdefault(key(g[t].name), g[t].name)
    main, *others = names.values()
    assert main
    era = ('1' if '2011' in g else '') + ('4' if '2014' in g else '')
    out.append([DISTRICTS.index(first.d), first.kind + era, '|'.join([main] + others), g['2017'].ne if '2017' in g else '', short(runs)])
out.sort(key=lambda u: (u[0], u[2], u[1]))
print(len(out), 'old places;', sum(state.values()), 'old wards:', dict(state))
TODAY = sorted({p['district'] for p in PALIKAS})
KIND = {'rural': 0, 'mun': 1, 'sub': 2, 'metro': 3}
strip = lambda s: re.sub(r'\s*(उपमहानगरपालिका|महानगरपालिका|नगरपालिका|गाउँपालिका)$', '', s)
NE = dict(re.findall(r"([a-z][a-z ]*) ([\u0900-\u097f][\u0900-\u097f ]*)", (HERE.parent.parent / 'tools/letter/names.ts').read_text(encoding='utf-8').split('const PLACES')[1].split('`')[1]))
LONG = {'Nawalparasi East': ('Nawalparasi (Bardaghat Susta East)', 'नवलपरासी (बर्दघाट सुस्ता पूर्व)'), 'Nawalparasi West': ('Nawalparasi (Bardaghat Susta West)', 'नवलपरासी (बर्दघाट सुस्ता पश्चिम)'), 'Rukum East': ('Rukum East', 'रुकुम पूर्व'), 'Rukum West': ('Rukum West', 'रुकुम पश्चिम'), 'Nawalparasi': ('Nawalparasi', 'नवलपरासी'), 'Rukum': ('Rukum', 'रुकुम')}
def named(d):
    if d in LONG: return list(LONG[d])
    best = max(NE, key=lambda n: like(n, d))
    assert like(best, d) > .75, (d, best)
    return [d, NE[best]]
PROVINCE = {p['district']: int(p['code'][0]) - 1 for p in PALIKAS}
places = {
    'districts': [named(d) for d in DISTRICTS], 'today': [named(d) + [PROVINCE[d]] for d in TODAY],
    'palikas': [[p['name'], strip(p['name_ne']), KIND[p['type']], TODAY.index(p['district']), int(p['wards'])] + ([p['was'], p['was_ne']] if p['was'] else []) for p in PALIKAS],
    # By column, which packs far better than by row. A ward run without a palika before it stays with the one before.
    'old': {'district': '\n'.join(str(u[0]) for u in out), 'kind': '\n'.join(u[1] for u in out), 'name': '\n'.join(u[2] for u in out), 'ne': '\n'.join(u[3] for u in out), 'wards': '\n'.join(u[4] for u in out)},
}
target = HERE.parent.parent / 'tools/address/places.json'
target.parent.mkdir(exist_ok=True)
target.write_text(json.dumps(places, ensure_ascii=False, separators=(',', ':')).replace('],[', '],\n[').replace('","', '",\n"') + '\n', encoding='utf-8')
print(target.stat().st_size, 'bytes')
