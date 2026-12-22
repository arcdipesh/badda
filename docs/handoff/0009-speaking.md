# 0009: Speaking to Badda

**Changed:** A microphone in the box on the home screen. `Platform.listen` in the contract, `packages/platform/src/speech.ts`, `apps/web/src/speak.tsx`. The cleaner now knows Nepali word endings, and numbers in words live in `packages/core/src/numbers.ts` instead of the slang list.

**Left to do:** Try it on real phones. Tests use a stand-in, so no real voice has been heard yet.

**How to test it:** `pnpm e2e e2e/voice.spec.ts`. By hand, in Chrome on Android: "पाँच रोपनी कति आना", "फोटो दुई सय केबी बनाइदेऊ", "twenty five times four".

**Watch out for:**

- Safari only listens when `start()` runs inside the tap. Do not put anything that waits before it on browsers without `available`.
- Add words a recogniser writes to `data/lexicon.json`, and the phrase to `spoken` in `data/routing-tests.json`.
- The note says where the sound goes. If that changes, change the note.
