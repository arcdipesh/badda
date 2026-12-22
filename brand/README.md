# Badda brand

22 Dec 2026. Taken unchanged from Dipesh's brand guide and design canvas.

**The name, logo and mascot belong to Dipesh Giri and are not covered by this repository's Apache-2.0 licence.** You may show them when you run, test or write about Badda. If you publish your own version of the app, use your own name, logo and character.

## Character

"Badda" means big brother: a respected, intelligent man who advises younger ones. He is calm, about 30, with dark tufted hair, dot eyes, a small chin beard and a crimson scarf. Never give him glasses, a moustache or full beard, a blue face or animal features.

Each drawing in `mascot/` works on white and on blue. `data/replies.json` says which one goes with each line.

| Pose | When | Gesture |
| --- | --- | --- |
| `ready` | Home, waiting | Namaste |
| `thinking` | Working something out | Finger on cheek |
| `working` | Processing a file | Holding a page |
| `explaining` | Tips and math steps | Raised finger |
| `done` | Result ready | Thumbs up |
| `not-sure` | Request unclear | Open palms |
| `sorry` | Something failed | Hand on chest |
| `offline` | No internet | Arms folded, eyes closed |
| `won` | Won Bagh-Chal | Raised fist |

## Colours

Only three, with no tints: blue `#003893`, white `#FFFFFF`, crimson `#DC143C`. Crimson on blue is hard to see, so keep a white line between them. In dark mode the page itself is blue.

## Type

Baloo 2 for headings, buttons and Badda's replies. Mukta for everything else.

## Buttons

- Solid blue: the one main action on a screen. Blue outline: other actions. Crimson: only what cannot be undone.
- At least 48 px tall, 18 px corners, 24 px icon and a label. Icon-only buttons need an `aria-label`.
- Keyboard focus: 3 px crimson outline, 3 px away.

## Icons

Lucide, unchanged, 24 px grid, 2 px stroke. Import them only from `@badda/ui`.

## Logo

In the wordmark the two d's are his eyes and the scarf is his smile. The app icon has a white background. At 48 px and below use `logo/small-mark.svg`. The Nepali wordmark is not drawn yet.
