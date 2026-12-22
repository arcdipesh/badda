# 0007: Statistics, and calmer colours

**Changed:** New tool `statistics` and new slot `stats`, with Badda's own engine. Every tool now has a `kind`, which sets the pastel behind its icon. Screens use grey and pastels; see `brand/README.md`.

**Left to do:** Someone who teaches statistics should read `tools/statistics/words.ts`. Opening Excel files directly, two-way ANOVA and logistic regression are not started.

**How to test it:** `pnpm check` and `pnpm e2e`. By hand: open Statistics, tap "Use example data", and go through every task. Then paste a real survey from a spreadsheet.

**Where things are:**

| File | Job |
| --- | --- |
| `packages/engines/src/stats/special.ts` | Normal, t, χ², F, binomial and Poisson. Both tails are worked out directly, so a tiny p keeps its digits |
| `.../basics.ts`, `regress.ts`, `engine.ts` | Averages, ranks, Shapiro-Wilk; least squares; one function per test |
| `tools/statistics/table.ts` | Turns pasted text or CSV into columns |
| `tools/statistics/view.tsx` | `asked` turns the boxes into questions for the engine, `Outcome` puts the answers into words |
| `tools/statistics/charts.tsx` | Every chart, drawn as SVG |

**Watch out for:**

- `tests/stats-bank.json` comes from `scripts/stats-bank.py`. Change the script, not the file.
- Never write "there is no difference". Say that this data does not show one.
- Two groups are compared with Welch's test, which does not need equal spread. χ² is without Yates' correction, and Fisher's exact p is shown for 2 × 2 tables.
- Quarters follow Excel's QUARTILE.INC. Skewness and kurtosis follow Excel's SKEW and KURT.
- Sample sizes always round up, so 500 people gives 218 where Krejcie and Morgan's table prints 217.
- Chart colours are `--mark` and `--mark-2`. Text in a chart never takes them.
