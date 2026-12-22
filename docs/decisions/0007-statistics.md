# 0007: Badda's own statistics engine

22 Dec 2026. Accepted.

| Choice | Why | Instead of |
| --- | --- | --- |
| Badda's own engine | Small, offline, and it has the survey measures that theses in Nepal use: Cronbach's α, RII, Cochran and Yamane sample sizes | simple-statistics with jStat (the plan), which has none of those; SciPy on Pyodide (a download of many MB) |
| SciPy, statsmodels and pandas as examiners | Nearly 3,000 numbers are compared in every test run | Trusting our own work |
| A sentence first, then the numbers | Many people run a test and cannot read the table | A table of symbols |
| Checks beside each result | A p-value means little when the data does not suit the test | Hoping people know |
| `kind` in the tool manifest | The home screen colours tools by what they are for | A colour in each tool |
