# 0010: Our own small engine for Nepali typing

22 Dec 2026. Accepted.

[NepType](https://github.com/anuphunt/nep-type) turns romanized Nepali into Nepali letters offline, and its code is MIT. It could not go in whole:

- Its dictionary is 287 MB. A phone on mobile data cannot fetch that.
- Its notices say the right to pass on the Aksharantar index is unresolved. That covers the index, and we treat the model trained on it the same way. Badda is public, so neither is used.

| Choice | Why |
| --- | --- |
| Every reading of the letters is tried against a list of 109,676 real words, and common words win | Small, quick, and it never invents a word when a real one fits |
| The word list comes from Nepali Wikipedia (CC BY-SA), as its own file | Clear licence. Share-alike covers the list, not the app |
| About 16,000 everyday verb forms are made from roots | An encyclopedia has no "पठाइदेऊ" |
| "ma" and "pani" look at the words beside them | म or मा, पनि or पानी: no list can tell |
| Two boxes, not a keyboard that changes letters as you type | Phone keyboards fight with text that changes under them |

**How good is it?** First choice right, on NepType's own test sentences. NepType's figures are the ones it publishes.

| Sentences | Used while building? | Badda, 0.4 MB | NepType, 287 MB |
| --- | --- | --- | --- |
| sentences | no | 97.5% | 95.5% |
| 3-general | no | 96.5% | 96.5% |
| 5-final | no | 96.0% | 94.2% |
| 6-joined | no | 91.6% | 89.1% |
| 2-context | yes | 94.1% | 95.6% |
| 4-patterns | yes | 95.1% | 92.4% |

The right word is among the choices shown 98.7% of the time or more. Those sentences were written with an AI model, so real chat may do worse. On the 4,092 harder words of the nepalipi test (many are foreign names), Badda gets about half first time and NepType 63%.
