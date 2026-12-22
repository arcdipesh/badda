# 0004: Cut-out engine and brand

22 Dec 2026. Accepted.

| Choice | Why | Instead of |
| --- | --- | --- |
| U²-Netp | 4.6 MB and Apache-2.0 | BiRefNet lite (115 MB at best), RMBG-2.0 (non-commercial) |
| Model file kept in this repository | The build does not depend on another site | Downloading it while building |
| Cross-origin isolation | Lets the model use several threads | One thread everywhere |
| `packages/ui` for icons | One place to change an icon | Importing Lucide in every tool |
| Dark mode is a blue page | The brand allows three colours and no tints | A darker navy |
| Name, logo and mascot kept outside Apache-2.0 | Copies of the app should not pass as Badda. The maintainer can still change this | Licensing the artwork with the code |
