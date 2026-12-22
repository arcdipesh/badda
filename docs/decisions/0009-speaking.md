# 0009: Speaking to Badda

22 Dec 2026. Accepted.

| Choice | Why | Instead of |
| --- | --- | --- |
| The browser's own speech service, behind `Platform.listen` | Knows Nepali, no download | A speech model in the app: the small ones are weak in Nepali and tens of megabytes |
| On the device when the browser says it can | Then no sound leaves the phone | Always the maker's server |
| A note the first time, before the microphone opens | Most browsers send the sound to their maker. People should know that before, not after | A line in the privacy page |
| Nepali first, English one tap away | A recogniser hears one language at a time | Guessing |
| Spoken words go through the same box and router as typed ones | A wrong word can be seen and corrected | A separate voice mode |

Speech is a device feature, not an engine slot, because it differs by browser and not by library. A model that runs in the app can replace it later behind the same `listen`.

**It needed better Nepali.** Recognisers write Devanagari with joined endings (फोटोको, घटाइदेऊ) and numbers in words (पाँच सय). At first 19 of 39 such phrases reached the wrong place or nowhere. `stems` in `text/clean.ts` and `joinNumbers` in `numbers.ts` fixed that, for typed requests too. On 36 new phrases, before adding any of their words, 25 opened the right tool, 9 showed it as a button, 2 were not understood and none opened a wrong one.
