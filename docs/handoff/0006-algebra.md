# 0006: Algebra and calculus

**Changed:** New tool `algebra` and new slot `algebra`, with Badda's own engine. New in `@badda/core`: `MathNode` (a formula as a tree), `mathText` and `asFraction`.

**Left to do:** A maths teacher should read the step lines in `tools/algebra/words.ts`, the Nepali ones above all. Matrices and differential equations are not started.

**How to test it:** `pnpm check` and `pnpm e2e`. By hand: "x^2 - 5x + 6 = 0 solve gara", "x^2 sin x ko derivative nikala", "integrate x e^x", "limit sin x / x x->0".

**Where things are** in `packages/engines/src/algebra/`:

| File | Job |
| --- | --- |
| expr.ts | Formulas as trees. `add`, `mul`, `pow` and `fn` always return a tidy one, so never build a node by hand unless it is only for show |
| parse.ts | Reads typed maths: "2x sin 3x", "√", Nepali digits |
| poly.ts | Polynomials, factors, simplify |
| derive, integrate, limit, solve | One job each. Each adds to a list of steps |
| engine.ts | Puts them together and checks the answer |

**Watch out for:**

- Every integral is differentiated again and compared by number before it is shown (`holds`), and every limit is compared with nearby values. Keep it that way: no answer is better than a wrong one.
- A new kind of step needs a line in `RULES`. A test fails without it.
- `tests/algebra-bank.json` comes from `scripts/algebra-bank.py`, which needs SymPy. Change the script, not the file.
- The order of methods in `work` in integrate.ts decides which steps people see. Try new ones after the old ones.
- The tool claims a formula at 0.95, above the calculator's 0.9, because the calculator reads x as "times".
- Formulas are drawn with MathML. Preact drops an attribute that is `false`, so `stretchy` is set with the word.
