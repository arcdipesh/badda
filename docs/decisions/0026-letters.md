# 0026: Nibedan

23 Dec 2026. Accepted. The first of the Nepal pillars in [PLAN.md](../PLAN.md).

**Fixed letters, filled in.** `tools/letter/letters.ts` holds 13 letters, whole, in Nepali and English. A sentence picks one and fills what it can. Nothing is written by a language model, so nothing surprising can stand in a paper someone signs.

**The form** follows official samples: date, office, subject, body, the declaration that it is true, the applicant, and what is attached. Sentences that change with the writer's gender ("गरेको/गरेकी छु") are avoided; a test checks this.

**Empty means dots,** to fill in by hand. Badda never asks for an account number or a citizenship number: those are always dots.

**Names are never guessed.** The typing engine wrote "Thapa" as थप. Names on the checked list in `names.ts` go in at once. For any other, Badda shows a spelling and the person presses it, or not.

**The PDF is a picture of the page,** at 200 dots an inch, because PDF writers do not join Nepali letters correctly. The words can be copied instead.

**A Word file too,** since 29 Dec. `tools/letter/word.ts` writes it by hand, without a library: a few small XML files in a zip. It holds real words, which Word shapes itself. It asks for Nirmala UI, the Nepali font that comes with Windows, and carries no font of its own.

**Badda does not send anything** and says that an office may have its own form. The lists of papers to attach are a start and can be changed; offices differ.
