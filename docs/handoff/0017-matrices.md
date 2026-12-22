# 0017: Matrices

**Changed:** A Matrix half in the algebra tool and a new slot `matrix`: determinant, inverse, A x = b, products, sums, transpose, rank, and eigenvalues with vectors. Exact fractions throughout, and each row operation is shown.

**Left to do:** Letters inside a matrix. A teacher to read the Nepali step lines.

**How to test it:** `pnpm vitest run tests/matrix.test.ts` checks 460 problems against SymPy. `python3 scripts/matrix-bank.py` makes new ones.

**Watch out for:** `solve` hides complex roots when a real one exists. `rootsOf` in the matrix engine works factor by factor for that reason.
