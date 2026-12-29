# 0031: A lighter start, Excel files, and state offices without .gov.np

29 Dec 2026. Accepted.

**The first visit** on a slow phone connection (1.6 Mbit/s, a processor 4 times slower) went from 362 KB to about 216 KB, and something is on the screen after 0.6 s, not 1.5 s.

| Choice | Why |
| --- | --- |
| Engines written by us are fetched when first used (`later` in `packages/engines/src/index.ts`) | Algebra and statistics were in everyone's first download |
| `index.html` holds a picture of the home page until the app arrives | A blank page looks broken. `e2e/start.spec.ts` checks that nothing jumps |
| One line of script in the page sets language and dark mode. The security rules allow that line only, by its fingerprint | A saved dark look used to flash white |
| A font of six letters for the button "नेपाली" | The English page fetched 113 KB for one word |
| The start may weigh 115 KB, not 150 | So it stays this way |

**Excel** (`packages/core/src/xlsx.ts`): the browser unzips the file and we read the cells. A library would be 300 KB or more, and we need values only.

**A tool can say "not mine"** with a claim below 0. "Make a QR code" looks like "read a QR code" word for word, and opening the wrong thing is worse than asking.

**nea.org.np** counts as official, although it does not end in `.gov.np`: Nepal Electricity Authority belongs to the state, and nobody else gives out meters. It is one name in `STATE` in `tools/services/read.ts`. Each new one needs a line here.
