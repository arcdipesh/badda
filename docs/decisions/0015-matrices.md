# 0015: Matrices have their own engine slot

22 Dec 2026. Accepted.

Matrices are the `matrix` slot in the contracts, with `MatrixTask` in and `MatrixAnswer` out. They are not new operations of `math`.

- The question is a grid, not a line of text. Putting grids into `math` would have changed every engine that fills it.
- The two can be swapped apart. A bigger algebra engine does not have to bring matrices with it.
- Row operations are written as text ("R₂ → R₂ − 3R₁"), because they are the same in Nepali and English. Everything else in a step is a name that the tool turns into words.

Our own code works with exact fractions. Decimals are read as fractions, so 0.1 stays one tenth. Limits: 5 × 5, and 3 × 3 for eigenvalues, because past that the working no longer fits a phone and the roots have no short form.

SymPy marks the answers: 460 problems in `tests/matrix-bank.json`. It is not part of the app.
