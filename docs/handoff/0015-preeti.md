# 0015: Preeti and Unicode

**Changed:** Tool `preeti`, slot `legacy-font`.

**Left to do:** Word files (.docx) that use the Preeti font: change only the parts in that font and keep the layout. Kantipur and PCS Nepali, which differ in a few keys.

**How to test it:** `pnpm vitest run tests/preeti.test.ts` sends all 109,676 words of the Nepali list to Preeti and back. 208 come back different, 0.05% by use, nearly all because the word list has a misspelling that the converter puts right (काे to को).

**Watch out for:** The library gives ॉ as two marks. `preeti.ts` repairs that; check it again when you update the library.
