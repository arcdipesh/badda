# 0006: Badda's own algebra engine

22 Dec 2026. Accepted.

| Choice | Why | Instead of |
| --- | --- | --- |
| Badda's own engine | Students need the steps, and it can check each answer. It is small and works offline | nerdamer (the plan), which gives answers without steps; SymPy on Pyodide (a download of many MB) |
| SymPy as the examiner only | A separate system catches our mistakes. It is not shipped | Marking our own work |
| Say "can't do this one" | A wrong answer in an exam is worse than none | A best guess |
| MathML | Built into browsers, read by screen readers, no download | KaTeX and its fonts |

SymPy can still be added later as a second `algebra` engine for problems this one gives up on.
