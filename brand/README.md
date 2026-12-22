# Badda brand

22 Dec 2026. From Dipesh's brand guide and design canvas, with calmer screen colours.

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

Changed 22 Dec 2026: Dipesh found the all-blue screens too much. Grey now carries the page, pastels say what kind of tool something is, and flag blue and crimson are accents.

| Name | Light | Dark | Use |
| --- | --- | --- | --- |
| Page | `#F3F4F6` | `#1D2026` | Behind everything |
| Card | `#FFFFFF` | `#282C34` | Tiles, boxes, buttons, tab bar |
| Ink | `#2F343D` | `#E6E8EC` | Words |
| Quiet | `#5A616E` | `#ADB3BE` | Hints and tab labels |
| Edge | `#868D9A` | `#7B8290` | Outline of anything you press or type in |
| Rule | `#DCDFE5` | `#3B404A` | Plain dividers |
| Blue | `#003893` | `#A9C3EE` | The one main button, focus |
| Sky | `#DFE8F6` | `#2C3A54` | Papers and photos, the greeting, what the person asked |
| Sage | `#DCECE4` | `#274137` | Numbers |
| Rose | `#F8E1E5` | `#4D2C34` | Games, problems, and actions that cannot be undone |

- Each pastel has a `-strong` partner for the icon or words on top. Every pair of words and background is at least 4.5 to 1, and edges at least 3 to 1.
- Use the names from `apps/web/src/style.css`, never a colour code.
- The mascot, logo and app icon keep the three flag colours: blue `#003893`, white `#FFFFFF`, crimson `#DC143C`. Bright crimson is only for him and the game tigers, the progress bar and the typing cursor.

## Type

Baloo 2 for headings, buttons and Badda's replies. Mukta for everything else.

## Buttons

- Solid blue: the one main action on a screen. White with a grey outline: other actions. Rose: only what cannot be undone.
- At least 48 px tall, 18 px corners, 24 px icon and a label. Icon-only buttons need an `aria-label`.
- Keyboard focus: 3 px blue outline, 3 px away.

## Icons

Lucide, unchanged, 24 px grid, 2 px stroke. Import them only from `@badda/ui`.

## Logo

In the wordmark the two d's are his eyes and the scarf is his smile. The app icon has a white background. At 48 px and below use `logo/small-mark.svg`. The Nepali wordmark is not drawn yet.
