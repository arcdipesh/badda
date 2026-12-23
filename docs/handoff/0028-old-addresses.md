# 0028: Old and new addresses

**Changed:** New tool `tools/address`, a letter `address` in `tools/letter`, and `scripts/addresses`. See [decision 0028](../decisions/0028-old-addresses.md).

**Left to do:** Ward numbers for these 14, from their own offices: Necha Salyan, Solu Dudhkunda, Rajbiraj, Sukhipur, Janakpurdham, Nagarain, Parawanipur, Marin, Annapurna (Myagdi), Binayi Tribeni, Susta, Jagadulla, Kapurkot, Lekam. Nepali names for the 970 or so old places that have only an English one. Renames after 2081.

**How to test it:** `pnpm vitest run tests/address.test.ts` and `pnpm exec playwright test e2e/address.spec.ts`.

**To correct a ward:** find out which table is wrong, and write down the source. Do not edit `places.json` by hand: the next build would undo it.
