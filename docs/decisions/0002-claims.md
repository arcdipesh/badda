# 0002: Tools can claim a phrase by its shape

22 Dec 2026. Accepted.

"25 * 4" and "2081-05-12" hold no words, so the intent engine has nothing to match. A manifest may now have `claims(query)`, which returns how sure the tool is, from 0 to 1. The router asks every tool first and uses the intent engine only when nobody claims the phrase at 0.6 or more.

A claim must come from the whole phrase being valid for the tool, not from one familiar word. Dates claim at 1, sums at 0.9 and unit amounts at 0.8, so "2081-05-12" is a date and not a subtraction.
