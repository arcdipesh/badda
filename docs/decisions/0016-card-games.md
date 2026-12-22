# 0016: Games with hidden cards

22 Dec 2026. Accepted.

`game-ai` is for two players with nothing hidden, so Callbreak needed the new slot `card-ai`. A game passes its rules, as before, plus two more things: how to guess what a player cannot see, and a quick sensible move.

- The engine deals the unseen cards at random many times, plays every move to the end on each deal, and keeps the move that did best on average.
- The tool removes the other hands before it asks. Badda's players know only their own cards and what has been played. A test swaps the other hands and checks that nothing changes.
- A guess must fit what the table has shown. If someone could not follow hearts, no guess gives them a heart.
- The number of guesses is fixed, not timed, so a deal replays the same way on every phone.

| Level | Guesses for each move |
| --- | --- |
| Easy | 0, the quick move |
| Medium | 20 |
| Hard | 80 |

Against three quick players, 120 guesses made its call on 95% of 400 deals; the quick players made 82 to 84%.

**House rules.** Callbreak differs from home to home. Badda starts with "beat the best card if you can", which can be switched off. Calls go from 1 to 8, a game is five deals, and a hand with no spade is dealt again. Sources: [Pagat](https://www.pagat.com/boston/call_bridge.html) and the rules printed by popular Callbreak apps.

**Tin Guti.** Working through all 5,390 positions shows that whoever starts can always win if the first piece may go in the middle. Badda closes the middle for that one piece, and then best play is a draw.
