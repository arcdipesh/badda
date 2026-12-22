# 0018: More statistics

**Changed:** Two-way ANOVA (type III, as SPSS gives it) with an interaction chart, repeated-measures ANOVA with the Greenhouse-Geisser correction, Friedman's test, and logistic regression with odds ratios. The algebra engine now opens each power once, which made its slowest case about six times faster.

**Left to do:** Factor analysis. Text columns as reasons in logistic regression. A statistics teacher to read the wording.

**How to test it:** `pnpm vitest run tests/stats.test.ts`. The new answers come from statsmodels, Pingouin and SciPy: `python3 scripts/stats-more-bank.py`.

**Watch out for:** Two-way ANOVA needs values in every pair of groups. Logistic regression stops with a reason when a column splits yes from no perfectly.
