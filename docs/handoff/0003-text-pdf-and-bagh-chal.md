# 0003: Read text, PDF and Bagh-Chal

**Changed:** New tools `read-text`, `pdf` and `bagh-chal`. New engine slots `ocr`, `qr`, `pdf-edit`, `pdf-render` and `game-ai`. The app now uses the flag's blue, red and white. The word matcher compares whole phrases (version 2), because loose words mixed up "photo compress" and "pdf compress".

**Left to do:** Edge finding for scans, share links, the mascot.

**How to test it:** `pnpm check` and `pnpm e2e`. By hand: photograph a printed notice and read it; turn three photos into a PDF; win a game on hard.

**Watch out for:**

- Tesseract, PDF.js and pdf-lib load when first used. The first two are kept offline after that, not on the first visit (`globIgnores` in `apps/web/vite.config.ts`).
- Tesseract.js 7 fails with "initialization failed" when language data is passed in as bytes, so it fetches from `/ocr/` instead.
- `tests/tools.test.ts` holds the rules of Bagh-Chal and the test kit for every `game-ai` engine.
- GitHub runs the browser tests in Safari and Firefox engines too. Look there after every push. Firefox opens a saved WebP in a new tab; changing the file's type did not stop it.
- Use lower-case `tabindex` on SVG parts. `tabIndex` is ignored there.
