# Credits

Third-party parts that ship inside the app.

| Part | Used for | Licence |
| --- | --- | --- |
| [Preact](https://preactjs.com) and Signals | Screens | MIT |
| [jSquash JPEG](https://github.com/jamsinclair/jSquash), built on MozJPEG | Photo compression | Apache-2.0; MozJPEG has its own BSD-style licence |
| [jSquash WebP](https://github.com/jamsinclair/jSquash), built on libwebp | Saving WebP photos | Apache-2.0; libwebp is BSD-3-Clause |
| [Tesseract.js](https://github.com/naptha/tesseract.js) with its Nepali and English data | Reading text | Apache-2.0; the data packages are marked MIT |
| [jsQR](https://github.com/cozmo/jsQR) | QR codes | Apache-2.0 |
| [pdf-lib](https://pdf-lib.js.org) | Making and joining PDFs | MIT |
| [PDF.js](https://mozilla.github.io/pdf.js/) | Showing PDF pages | Apache-2.0; its image decoders carry their own licences in `pdfjs-dist/wasm` |
| [U²-Netp](https://github.com/xuebinqin/U-2-Net) | Removing backgrounds | Apache-2.0 |
| [ONNX Runtime Web](https://github.com/microsoft/onnxruntime) | Running the model | MIT |
| [NepType](https://github.com/anuphunt/nep-type) by Anup Dhakal and contributors | Reading costs and everyday spellings for Nepali typing | MIT |
| [Android Browser Helper](https://github.com/GoogleChrome/android-browser-helper) | The Android app | Apache-2.0 |
| [legacy-fonts-to-unicode](https://github.com/osamamumtaz01/legacy-fonts-to-unicode) by Osama Mumtaz, with a table by Roj Tamang and Navraj Bhattarai | Preeti and Unicode | MIT for the part used |
| [Lucide](https://lucide.dev) | Icons | ISC |
| [Workbox](https://developer.chrome.com/docs/workbox) | Offline use | MIT |
| [Baloo 2](https://github.com/EkType/Baloo2) by Ek Type | Headings | OFL-1.1 |
| [Mukta](https://github.com/EkType/Mukta) by Ek Type | Text | OFL-1.1 |

## LGPL part

[libheif](https://github.com/strukturag/libheif) and [libde265](https://github.com/strukturag/libde265), packaged as [libheif-js](https://github.com/catdad-experiments/libheif-js) 1.23.7, open HEIC photos. They are licensed under LGPL-3.0.

- They ship unchanged and whole in `/heic/`, with the licence text in `/heic/LICENSE.txt`.
- Nothing from them is mixed into Badda's own code. `heic/worker.js` loads them and talks to the app by messages.
- To use your own build, replace `/heic/libheif.js` and `/heic/libheif.wasm`.
- The files load only on devices that cannot open HEIC by themselves.

## Data

**Bikram Sambat calendar, 2000 to 2089 BS.** Month lengths were compared across four npm packages: [nepali-date-converter](https://www.npmjs.com/package/nepali-date-converter) (MIT), [bikram-sambat](https://www.npmjs.com/package/bikram-sambat) (Apache-2.0), [ad-bs-converter](https://www.npmjs.com/package/ad-bs-converter) (ISC) and [@sbmdkl/nepali-date-converter](https://www.npmjs.com/package/@sbmdkl/nepali-date-converter) (MIT). All four agree on every month in that range. They disagree on some earlier years, so those are left out.

**Nepali words.** `nepali/words.txt` counts words in [Nepali Wikipedia](https://ne.wikipedia.org). NepType made the list; both it and Badda's shortened copy are under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). It ships as a separate file with `nepali/LICENSE.txt` beside it.

**Tithi.** Worked out with the rules of the Surya Siddhanta, and checked against published patro data collected by [bibhuticoder](https://github.com/bibhuticoder/nepali-calendar-api) and [the-value-crew](https://github.com/the-value-crew/nepali-calendar-api). Their data is not in the app.

**Public holidays, 2083 BS.** From the Ministry of Home Affairs notice in the Nepal Gazette of 18 Falgun 2082, as listed by [Pradhan & Associates](https://pradhanlaw.com/publications/list-of-public-holidays-2083-202627) and [College Nepal](https://www.collegenp.com/article/list-of-public-holidays-of-nepal-2083). The two agree on every dated day.

**Old and new addresses.** `tools/address/places.json` is worked out from three tables in [nepal_data](https://github.com/code-geek/nepal_data) by Ashish Acharya and contributors (MIT). Two of them were made by the Nepal Poverty Team of the World Bank, which published them in [nepal_wards_mapping](https://github.com/Suraj1127/nepal_wards_mapping) without naming a licence. The third follows the gazette of March 2017. Today's names were compared with [py-nepali](https://github.com/opensource-nepal/py-nepali) (MIT), the [2079 local election lists](https://github.com/ErKiran/2079-local-election-candidate-list) and, for names and ward counts, the [palika data audit](https://github.com/madaneeyy/nepal-palika-data-audit) by Madan Pandey (ODbL), which follows the register of the Survey Department published by UN OCHA and the 2021 census.

**Dharni, pathi and tola.** Values from Nepal's 1968 weights and measures act, as listed at [nepalilanguage.org](https://nepalilanguage.org/numbers). They should be checked against the act itself.

**Algebra test problems.** Answers in `tests/algebra-bank.json` and `tests/matrix-bank.json` were worked out with [SymPy](https://www.sympy.org) (BSD-3-Clause). It is not part of the app.

**Statistics test answers.** `tests/stats-bank.json` was worked out with [SciPy](https://scipy.org), [statsmodels](https://www.statsmodels.org) and [pandas](https://pandas.pydata.org) (all BSD-3-Clause), and includes the public Longley dataset. They are not part of the app. `tests/stats-more-bank.json` also used [Pingouin](https://pingouin-stats.org) (GPL-3.0). None of these are part of the app.

**Research papers.** Search results come live from [OpenAlex](https://openalex.org) (CC0) and [Crossref](https://www.crossref.org). `tests/papers/recorded.json` and `tools/papers/example.json` hold a few of their records, saved on 22 December 2026.

`brand/fonts/nepali-button.woff2` is six letters cut out of Baloo 2 (SIL Open Font License 1.1), for the language button.
