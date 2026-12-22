"""Rebuilds packages/engines/data/nepali/ from a checkout of NepType: python3 scripts/nepali-words.py path/to/nep-type

words.txt   Nepali Wikipedia word counts (CC BY-SA 4.0), sorted, each line sharing its start with the line before.
chat.txt    Everyday romanized spellings, and common English words in Nepali, written by the NepType project (MIT).
Aksharantar data is left out on purpose: the right to pass it on is unresolved.
"""
import json, math, sys
src, out = sys.argv[1], 'packages/engines/data/nepali/'
words = [line.rstrip('\n').split('\t') for line in open(f'{src}/engine/data/trusted-words.tsv', encoding='utf-8') if not line.startswith('#')]
lines, before = [], ''
# JavaScript compares UTF-16 units; every letter here is in the same plane, so plain sorting agrees.
for word, count in sorted((w, int(n)) for w, n in words):
    shared = 0
    while shared < min(len(before), len(word), 60) and before[shared] == word[shared]:
        shared += 1
    lines.append(chr(48 + shared) + word[shared:] + '\t' + str(round(math.log2(count) * 4)))
    before = word
open(out + 'words.txt', 'w', encoding='utf-8').write('\n'.join(lines) + '\n')
spellings = json.load(open(f'{src}/engine/data/common-spelling-preferences.json', encoding='utf-8'))['spellings']
# Everyday English words as Nepali writes them ("photo" is फोटो). A Nepali reading of the same letters goes first.
for line in open(f'{src}/data/sources/english-nepali-reviewed.tsv', encoding='utf-8'):
    if line.startswith('#') or '\t' not in line: continue
    english, nepali = line.rstrip('\n').split('\t')[:2]
    spellings.setdefault(english.lower(), [])
    if nepali not in spellings[english.lower()]: spellings[english.lower()].append(nepali)
open(out + 'chat.txt', 'w', encoding='utf-8').write(''.join(f'{roman}\t{" ".join(nepali)}\n' for roman, nepali in sorted(spellings.items()) if nepali and all(' ' not in n for n in nepali)))
print(len(lines), 'words,', len(spellings), 'chat spellings')
