# Status

Last updated 22 Dec 2026, version 2026.12.2. Current step: finishing Foundations while the first Phase 1 tools are built.

| Plan | State | Left to do |
| --- | --- | --- |
| F1 Repository and shell | Nearly done | Connect Cloudflare Pages ([DEPLOY.md](DEPLOY.md)); install once on a real Android phone, iPhone and desktop |
| F2 Contracts and engine host | Done | |
| F3 Command box and intent | Working with word rules | Decide whether Kitta's trained model may be published here, then add it as a second `intent` engine |
| F4 Pilots | Built | Try on a 3 GB Android phone and an iPhone. **Gate 1** is not passed until then |
| P1 Photo, recent requests | Built, except HEIC | HEIC needs libheif, which is LGPL: maintainer decision |
| P2 Read text, Scan | Not started | |
| P5 Sums, units, dates | Built | Review by a second person |

## What works today

- **Photo:** size limit, exact pixels, JPG, PNG and WebP
- **Calculator:** exact fractions, percentages, lakh and crore, Nepali word order ("1200 ma 13% jod")
- **Units:** length, weight, volume and temperature, with tola, dharni, pau, mana, pathi and muri
- **Nepali dates:** BS to AD and back, 2000 to 2089 BS, with the weekday
- **Land units:** ropani and bigha systems, square metres and feet
- Requests in English, romanized Nepali and Devanagari, with buttons when Badda is unsure
- Recent requests, English and Nepali screens, light and dark, offline after one visit

## Known limits

- HEIC photos open only where the browser can read them (Safari).
- A number date such as 2030-01-15 is read as AD up to 2043 and as BS from 2044. The Calendar box switches it.
- Nepali number words work for units and land, but not inside sums.
- Nepali reply lines need a review by a second native speaker.

## Who has what

Nobody has claimed a task yet. Add your name here when you start one.
