# Plan

Badda is one TypeScript codebase. Every feature is a plug-in tool, every heavy library sits behind a swappable engine slot, and every device difference sits behind one platform layer. `packages/core/src/contracts.ts` holds the contracts.

Dates assume one main developer. Progress is in [STATUS.md](STATUS.md).

| Plan | Week of | Build | Done when |
| --- | --- | --- | --- |
| F1 | 28 Dec 2026 | Repository, docs, checks, deploy, empty shell | A push publishes a preview that installs on Android, iPhone and desktop |
| F2 | 4 Jan 2027 | Contracts, tool registry, engine host, platform layer | Config alone swaps two engines |
| F3 | 11 Jan | Command box, slang cleaner, intent engine, fallback buttons | Test phrases reach the right tool offline |
| F4 | 18 Jan | Pilots: land units, and photo compress on two engines | **Gate 1:** both work offline on all three platforms |
| P1 | 25 Jan | Photo module, history | First 100 testers invited |
| P2 | 1 Feb | Read text (OCR, QR), Scan | A printed Nepali page is read; several pages become one PDF |
| P3 | 8 Feb | PDF module, Share links | A 50-page PDF does not freeze a mid-range phone |
| P4 | 15 Feb | Background removal | Under 5 s on a mid-range phone |
| P5 | 22 Feb | Everyday math, units, BS–AD dates | Dates match a reference calendar |
| P6 | 1 Mar | Bagh-Chal | Full offline game at three levels |
| P7 | 8 Mar | Voice, slang list, feedback | 300 testers; missed phrases reviewed weekly |
| P8 | 15 Mar | Fixes, speed, accessibility | **Gate 2:** beta results written up |
| R1 | 22 Mar | Algebra and calculus | Textbook problem set passes |
| R2 | 19 Apr | University statistics | Results match SciPy on the same data |
| R3 | 10 May | Nepal research papers | Duplicate-free results, open links first |
| R4 | 24 May | Play Store app, launch | **Gate 3:** public release at badda.org |

## Direction, checked 23 Dec 2026

Badda is a free place to get everyday things done in Nepal. The first builds covered files, sums and study well, and left out most of what is about Nepal's offices and papers. That comes next.

| Pillar | State | Next |
| --- | --- | --- |
| Digital tools | Strong | Make QR codes; a blurred background |
| Badda Board | 2D built | Boards on other devices, dates on steps, then 3D |
| Letters (nibedan) | 14 letters built (N1), as PDF and Word | A native reader checks the wording |
| Government services (sarkari sewa) | 26 services and 77 district offices built (N2) | Compare four entries with the offices; water; more fees |
| Old and new addresses | Built (N3): 4,156 old places, 753 palikas | Ward numbers of 14 palikas; people who know their old ward to check it |
| Study and jobs (Lok Sewa) | Built (N4): five exams, 127 written questions, 23 kinds Badda makes | A teacher reads the questions; English, Nepali grammar and current affairs; the Commission's own syllabus files |
| Games | Three local ones | Chess, four in a row and checkers, two people on one phone first |
| Donations | Not built | A page that shows what running Badda costs and what came in |

Until a pillar is built, Badda must say he cannot do it, and never open something else instead.

Later: more local games, optional sync, an iPhone App Store app, and an opt-in LLM fallback that is off by default.

F1 to F4 run in order. After Gate 1, P1 to P6 can run side by side. After Gate 2, so can R1 to R3.

## Engine slots

Slots are added when their first tool is built. `intent`, `image-codec`, `arithmetic`, `ocr`, `qr`, `pdf-edit`, `pdf-render`, `game-ai`, `cutout`, `scan-edges`, `heic` and `translit` exist today.

| Slot | Default | Swap to |
| --- | --- | --- |
| intent | Word rules | Trained word-pattern model |
| image-codec | jSquash (MozJPEG, libwebp) | Browser |
| heic | libheif, only where the browser cannot open HEIC | Another decoder |
| cutout | U²-Netp | BiRefNet lite, desktop only |
| ocr | Tesseract | ONNX OCR model |
| legacy-font | legacy-fonts-to-unicode | Own table |
| translit | Badda's own, on a Nepali word list | NepType on a desktop |
| qr | jsQR | Browser BarcodeDetector |
| scan-edges | Badda's own line finder | OpenCV.js |
| pdf-render | pdf.js | PDFium |
| pdf-edit | pdf-lib | qpdf |
| arithmetic | Own exact-fraction engine | math.js |
| algebra | Badda's own, with steps | SymPy on Pyodide |
| matrix | Badda's own, exact fractions with steps | SymPy on Pyodide |
| stats | Badda's own, matched to SciPy | SciPy on Pyodide |
| game-ai | Alpha-beta search | Monte Carlo search |
| papers | OpenAlex and Crossref (NepJOL) | Own index |

Not planned: a DWG viewer.

Badda's own server is one small file, `packages/server/src/api.ts`. It stores locked files and feedback, and nothing else.
