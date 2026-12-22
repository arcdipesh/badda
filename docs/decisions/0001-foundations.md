# 0001: Foundation choices

22 Dec 2026. Accepted by Dipesh for the first public version.

| Choice | Why | Instead of |
| --- | --- | --- |
| Offline-first web app | One codebase for every device; files stay private; hosting is almost free | Native apps, server processing |
| Swappable engine slots | A slow or badly licensed library can be replaced without touching a tool | Tools importing libraries directly |
| Preact with Signals | Small and well known | React (heavier), plain web components (more code) |
| Apache-2.0 | Permissive, with a patent grant | MIT, AGPL |
| Word-rule intent engine first | No training data or outside code needed; every match can be explained | Starting with a trained model |
| No LLM | Same input gives the same answer, offline | |

No code from Kitta is in this repository.
