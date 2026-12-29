# Status

Last updated 29 Dec 2026, version 2026.12.44. Current step: the site is live at https://badda.org. Next: first testers on real phones, then letters as Word files and the donation page.

| Plan | State | Left to do |
| --- | --- | --- |
| F1 Repository and shell | Done, live on Cloudflare Workers | Install once on a real Android phone, iPhone and desktop |
| F2 Contracts and engine host | Done | |
| F3 Command box and intent | Working with word rules | Decide whether Kitta's trained model may be published here, then add it as a second `intent` engine |
| F4 Pilots | Built | Try on a 3 GB Android phone and an iPhone. **Gate 1** is not passed until then |
| P1 Photo, history | Built, with iPhone HEIC photos, and an editor since 29 Dec | Try photos from a real iPhone; try the crop corners and sliders with fingers on a real phone |
| P2 Read text, Scan | Built | Try real papers: creased, shiny, on a white table, in poor light |
| P3 PDF, Share links | Built. Share links were tested on Cloudflare's own runtime, on a computer | Share links work on the live site (checked 23 Dec); a 50-page PDF on a real phone |
| P4 Background removal | Built | Time it on a real phone: the goal is under 5 s. On a 2-core test machine it takes about 3 s, plus 3 s to start the first time |
| P5 Sums, units, dates | Built | Review by a second person |
| P6 Bagh-Chal | Built, three levels | Players needed: is hard hard enough, and quick enough on a cheap phone? |
| P7 Feedback | Built, and on | Read the notes every week |
| R1 Algebra and calculus | Built | A maths teacher to read the Nepali step lines; try it on a phone |
| R2 Statistics | Built | Someone who teaches statistics to read the wording, in Nepali above all; try real survey data |
| R3 Research papers | Built | Try it on the live site; before launch, a free OpenAlex key behind a small Cloudflare function, or our own index (see [decision 0008](decisions/0008-papers.md)) |
| Speaking to Badda | Built (not in the first plan) | Try it on real phones, in Nepali and English, in a noisy room |
| Nepali typing | Built (not in the first plan) | Real chat messages; someone who writes Nepali well to read the verb forms in `translit/forms.ts` |
| Badda Board | Built, 2D | Try it with fingers on a real phone; 3D; boards on other devices (see [decision 0024](decisions/0024-badda-board.md)) |
| R4 Play Store app, launch | App project built on GitHub for every change. Store text and pictures drafted | Live site, developer account, signing key, 12 testers for 14 days: see [PLAY.md](PLAY.md) |
| iPhone app | Built and tested in a simulator by GitHub | A real iPhone, an Apple account and a licence question: see [IOS.md](IOS.md) |
| Brand | Mascot, logo, icons and calmer grey and pastel screens in place | Nepali wordmark; check the look on real phones |

## What works today

- **Sarkari sewa:** 26 government services and all 77 district offices: which office, its real address, what to take and some fees, each with its source and date. Tells whether a pasted address is the government's
- **Lok Sewa:** practice in tens or as a whole paper with the real marking, the ones you missed again, what five exams ask, and dates that disappear when they pass. Answers can be typed or spoken in the box
- **Old and new address:** from an old VDC or municipality and ward to today's municipality and ward, and back. In both scripts, offline, with the letter to the ward
- **Nibedan:** 14 letters for the ward, office, school, bank and more, in Nepali or English, from one sentence, as a PDF to print
- **Next steps:** the suggestions under the box follow the file (a letter, a face, an iPhone photo, a table, Preeti text) and what was just done to it
- **Badda Board:** mind maps, flowcharts, timelines and groups, made by talking or by hand. Pipes have meanings, so it can say what comes first and what waits for what. Takes photos, Excel, CSV and indented text; saves a picture or a list
- **Scan:** finds the page, straightens it, cleans it up, and joins pages into one A4 PDF
- **Type Nepali:** romanized words to Nepali letters, offline, with other spellings one tap away
- **Preeti and Unicode:** old Preeti text to Unicode and back; it works out which way by itself
- **Read text:** printed Nepali and English, and QR codes
- **Remove a background:** clear, white, blue, red or any colour, with a brush to fix what was missed
- **Share:** a locked link to a photo or document that runs out after 1, 3 or 7 days (once the site has storage)
- **PDF:** photos to PDF, join, pick pages, make smaller, pages to photos
- **Ask an AI:** a second look at requests Badda missed. Off by default, it can only name a tool (once the site has the binding)
- **Your other devices:** history, saved papers, spellings and language kept the same, locked, with a code instead of an account (once the site has storage)
- **Talk:** he answers to namaste, "timi ko hau" and "what can you do"
- **The box:** type, speak, attach, drop or paste; the request runs on the file, and the result is ready for the next request
- **Home page:** today's Nepali date, tithi or holiday, and a clock
- **Games:** Bagh-Chal as goats or tigers, Callbreak with three players from Badda, and Tin Guti, each at three levels
- **Photo:** crop, straighten, turn, mirror, light, contrast, colour, warmth, sharpness and blur, by hand or by saying it, always from the original and with undo. Name and date on the photo. Size limit, exact pixels, passport size, JPG, PNG and WebP
- **Algebra and calculus:** equations, simultaneous equations, factors, derivatives, integrals and limits, and matrices, with the steps
- **Research papers:** papers about Nepal or by people working there, free ones first, with a list to keep and citations as APA, for Zotero and Mendeley, and for LaTeX
- **Statistics:** paste cells or open an Excel or CSV file, then averages, group tests, two-way and repeated-measures ANOVA, regression, logistic regression, χ², survey questions (Cronbach's α and RII), probability and sample size, with charts and a line to copy into a report
- **Calculator:** exact fractions, percentages, lakh and crore, Nepali word order ("1200 ma 13% jod")
- **Units:** length, weight, volume and temperature, with tola, dharni, pau, mana, pathi and muri
- **Nepali calendar:** a month at a time with the AD days, tithi and the 2083 public holidays, "dashain kahile ho", BS to AD and back, 2000 to 2089 BS, and an age in years, months and days
- **Land units:** ropani and bigha systems, square metres and feet
- Requests in English, romanized Nepali and Devanagari, typed or spoken, with buttons when Badda is unsure
- Files shared from other apps on Android, and "Open with" on a computer, once Badda is installed
- History, English and Nepali screens, light and dark, offline after one visit

## Known limits

- Text reading downloads about 9 MB the first time. It is made for print, not handwriting.
- Background removal downloads about 9 MB the first time. It keeps one main subject and can leave scraps of a busy background, which the brush takes away.
- The photo editor does not know where a face is. For passport size it keeps the upper part, and the frame has to be checked by eye. Sharpening cannot save a very blurred photo.
- "Make smaller" turns PDF pages into pictures, so their text can no longer be selected.
- Firefox opens a saved WebP photo in a new tab. Not yet checked by hand whether it also lands in Downloads.
- Nepali typing is weaker on foreign names and rare words: on 4,092 mixed test words, about half come out right first time. Everyday sentences do much better (see [decision 0010](decisions/0010-nepali-typing.md)).
- Share links hold one file of up to 10 MB. The free Cloudflare plan stores 1 GB in all and takes 1,000 new links and notes a day; after that Badda says it is busy, and nothing is charged.
- A stopped link can still open for up to about a minute in places that opened it before.
- Preeti text only, not whole Word files. English words inside Preeti text change too.
- PDFs with a password must be unlocked first.
- Opening HEIC photos downloads about 0.6 MB the first time, on devices that cannot open them alone.
- The page finder was measured on 60 made-up photos: all within 3% of the true corners, 58 within 1.5%. Real photos will be harder.
- The clean look can lighten a large grey picture, because it looks like shaded paper. "As in the photo" keeps it.
- Matrices go up to 5 × 5, numbers only. Eigenvalues up to 3 × 3, with vectors when the value is a whole number or a fraction.
- Algebra gives real answers for one letter at a time, plus sets of straight-line equations. No differential equations or inequalities yet.
- On 875 problems marked by SymPy, algebra got all of them. On 63 textbook integrals it had not seen before, it could not do 5, such as √(tan x), and said so.
- A board stays on the device it was made on. It takes at most 200 rows of a table. Badda draws what people tell him; he does not think up what goes on a mind map.
- Excel files: .xlsx only, values and not formulas or charts. Old .xls files and files with a password are refused with the reason.
- Badda reads QR codes but does not make them yet.
- Fees are in for passports, citizenship and ward registrations only. Driving licence fees differ between provinces and between official pages, so none is shown.
- Statistics draws at most 400 dots a group and 1,500 in a scatter, but always counts every value.
- No factor analysis yet.
- Paper search needs the internet every time. OpenAlex allows about 100 searches a day for each internet address without a key, and one Badda search uses up to two. Phones on one network often share an address. When it runs out, Badda goes on with Crossref and says so.
- Papers with no DOI that only sit in a university library, such as many Nepali theses, are often in neither catalogue.
- APA citations are plain text, without italics.
- Holidays are in for 2083 only. Eid and days announced during the year are not included. Tithi is worked out the traditional way; on recent years it matches printed patros on 96% of days, and on days that are too close to call Badda shows both names.
- A number date such as 2030-01-15 is read as AD up to 2043 and as BS from 2044. The Calendar box switches it.
- Speaking needs internet in most browsers, and the browser's maker turns the sound into text. Firefox has no such service, so there is no microphone button there. An iPhone app opened from the home screen may refuse it.
- Numbers in words work up to अर्ब, in Nepali and English. "छ" at the end of a sentence is read as "is", not six.
- Nepali reply lines need a review by a second native speaker.

## Who has what

Nobody has claimed a task yet. Add your name here when you start one.
