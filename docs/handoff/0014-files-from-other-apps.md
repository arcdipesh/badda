# 0014: Files from other apps, install guide, Kitta link

**Changed:** `Platform.onOpened`, `packages/platform/src/open-with.js` (part of the offline worker), page `#/open`, `opens` in the manifests of tools that take files. An install guide in Settings. A link to kitta.cc under Land units. The Android app gained the share sheet entry and the file provider that its splash picture needs.

**Left to do:** Try it on a phone, from Viber, Gallery and Files.

**How to test it:** `pnpm e2e e2e/opened.spec.ts` sends the same form that Android sends.

**Watch out for:** Badda must have been opened once, online, before the share sheet works: the offline worker has to be in place first.
