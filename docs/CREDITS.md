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
| [Lucide](https://lucide.dev) | Icons | ISC |
| [Workbox](https://developer.chrome.com/docs/workbox) | Offline use | MIT |
| [Baloo 2](https://github.com/EkType/Baloo2) by Ek Type | Headings | OFL-1.1 |
| [Mukta](https://github.com/EkType/Mukta) by Ek Type | Text | OFL-1.1 |

## Data

**Bikram Sambat calendar, 2000 to 2089 BS.** Month lengths were compared across four npm packages: [nepali-date-converter](https://www.npmjs.com/package/nepali-date-converter) (MIT), [bikram-sambat](https://www.npmjs.com/package/bikram-sambat) (Apache-2.0), [ad-bs-converter](https://www.npmjs.com/package/ad-bs-converter) (ISC) and [@sbmdkl/nepali-date-converter](https://www.npmjs.com/package/@sbmdkl/nepali-date-converter) (MIT). All four agree on every month in that range. They disagree on some earlier years, so those are left out.

**Dharni, pathi and tola.** Values from Nepal's 1968 weights and measures act, as listed at [nepalilanguage.org](https://nepalilanguage.org/numbers). They should be checked against the act itself.
