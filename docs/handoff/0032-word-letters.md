# 0032: Letters as Word files

**Changed:** A nibedan can be saved as a Word file (`tools/letter/word.ts`), with the button or by saying "word ma banau". See [decision 0026](../decisions/0026-letters.md).

**Left to do:** Open one in Microsoft Word on Windows, and in Word or Google Docs on a phone. It was only opened in LibreOffice and python-docx. The "Share" button still sends the PDF.

**How to test it:** `pnpm vitest run tests/letter.test.ts` and `pnpm exec playwright test e2e/letter.spec.ts`.

**Watch out for:** The order of the parts inside `pPr` and `rPr` is fixed. LibreOffice forgives a wrong order, Word does not.
