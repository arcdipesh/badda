# 0003: Slots for text, PDF and games

22 Dec 2026. Accepted.

| Choice | Why |
| --- | --- |
| Five new slots | Each library stays replaceable on its own |
| `Platform.copy` | Copying text differs by device, so tools may not call it directly |
| Games pass their rules to `game-ai` | One engine can play any two-player game with nothing hidden |
| Search depth is fixed, not timed | The same game replays the same way on a fast and a slow phone |
| Big engines have their own size limits in `scripts/budget.mjs` | They load only when used; the shell limit is unchanged |
