# 0027: Sarkari sewa

23 Dec 2026. Accepted. The second of the Nepal pillars in [PLAN.md](../PLAN.md).

**A small, checked list.** `tools/services/services.ts` holds 17 services: which office, the real address, what to take, and where that was read. It works offline and sends nothing: a person presses a link, or does not.

**Rules, held by tests:**

- Badda links only to names that end in `.gov.np`.
- A list of papers comes from a government page, never from the news. Without one, Badda says to ask the office.
- Every entry shows its source and the day it was compared. After 180 days it warns that it may be old.

**Why so strict.** While collecting these, four well-known addresses turned out to be old: the driving licence moved to seven provincial sites in July 2026, attestation to a new system in August, company registration to CAMIS, and Lok Sewa applications to `psconline1`. Several sites that call themselves "police report online" are not the police.

**"Is this site official?"** Paste an address, and Badda looks at how its name ends, read the way a browser reads it. `nepal.gov.np@bad.com` and `nepal.gov.np.bad.com` are both bad.com. He never opens the address.

**`ask` in the contracts:** a tool can offer a ready sentence for another tool, such as the nibedan for a copy of citizenship. Only after a press.

**Once a month** the "Official links" workflow opens each government address that stands in `services.ts`, once, one after another (`scripts/check-links.mjs`; the owner agreed on 23 Dec 2026). It fails when a name or page is gone, or leads away from the government. An office that does not answer GitHub's computer, or whose certificate cannot be checked from there, is only reported. It does not replace reading the sources again, and it does not try addresses that are not in the list.
