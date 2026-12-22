# 0005: Our own page finder, and one LGPL part

22 Dec 2026. Accepted. Dipesh chose mixed licensing for the project.

| Choice | Why | Instead of |
| --- | --- | --- |
| Badda's own page finder | About 300 lines and no download | OpenCV.js (several MB), Kitta's scanner (not cleared for a public repository) |
| Corners are always shown before a page is kept | A wrong guess costs one drag, not a bad scan | Cropping without asking |
| libheif for HEIC, in separate files | iPhone photos are common, and no permissively licensed decoder is ready for the web | Leaving HEIC out |
| `camera` option when picking files | Opens the phone's camera without asking for camera permission | A live camera view |
