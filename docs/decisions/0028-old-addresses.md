# 0028: Old and new addresses

23 Dec 2026. Accepted. The third of the Nepal pillars in [PLAN.md](../PLAN.md).

Citizenship papers and land papers still carry the VDC and ward from before 2073. People need the municipality and ward of today, and forms ask for both.

**Three tables, not one.** Two were made by the World Bank in Nepal, for the places of 2011 and of 2014. One follows the first gazette of March 2017. `scripts/addresses/build.py` joins them, so that anyone can make `places.json` again.

- A table is believed about a palika only if its wards there are exactly the wards the palika has today (6,743 in all, as in the 2021 census). For 14 palikas no table fits: Badda then gives the municipality, says that he is not sure of the ward, and gives no number.
- Two tables that agree win against one. If they are split, or a ward was divided, every answer is shown.
- 80% of the 38,504 old wards have the same answer in two or three tables. Places that became a municipality in 2071 stand in one table only, and the page says so.

**Two sets of old places.** Many VDCs became municipalities in 2071 and 2072, often with the name of one of them. Chainpur VDC ward 4 and Chainpur Municipality ward 4 are different places. Both are kept, and the person chooses.

**Names of today.** About 40 palikas have a new name since the tables were made. `scripts/addresses/palikas.csv` has the names of the 2079 local election, and Sukidaha (Rolpa), which got its name back in Bhadra 2081. A person who changes that file changes what Badda says, so every change needs a source.

**Close is not the same.** If no place has the name, Badda offers those that sound like it and never picks one himself. A wrong ward in an official paper costs people days.

**It is not a certificate.** The page says that the ward office decides, and offers the letter that asks the ward to certify it (`address` in `tools/letter`).

**Why the data is stored by column:** as rows it was over the 100 KB limit for one part of the app. By column it is 85 KB.
