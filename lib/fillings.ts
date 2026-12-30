/**
 * The ways to fill a 4 × 4 grid with the numbers 1 to 16 so that every row,
 * column and diagonal increases. There are 169, and one walk visits them all:
 * from each to the next, two neighbouring numbers trade places.
 * `npm run check:math` counts the grids and follows the walk.
 */

export const SIDE = 4;

/** Ways to fill a 4 × n grid, for n = 1, 2, 3, …: OEIS A181198. */
export const WAYS = [1, 1, 8, 169, 6392, 352184];

/** Where the walk starts: the number in each cell, row by row. */
export const FIRST = Array.from({ length: SIDE * SIDE }, (_, i) => i + 1);

/** One hexadecimal digit per step: v trades places with v + 1. */
export const WALK =
  "4535895939594979493953639363c6d9dbd3b9d9b9dad3dad6ad5d7d5d3d7d5747d747a4b7bdb7b9dbd7d8dbd8d48d5db5d53bdb5dbd857b7535b7b53b3d3739d73b35b7b535b5d753739737b353735397573575";

/** All 169, in the order of the walk, each as the cells its numbers sit in: GRIDS[i][v − 1] = cell. */
export const GRIDS: number[][] = [FIRST.map((_, cell) => cell)];
for (const digit of WALK) GRIDS.push(swapped(GRIDS[GRIDS.length - 1], parseInt(digit, 16)));

const index = new Map(GRIDS.map((places, i) => [places.join(), i]));

/** The grid in which v and v + 1 have traded places, or null where a line would no longer increase. */
export const trade = (grid: number, v: number): number | null =>
  v < 1 || v >= SIDE * SIDE ? null : index.get(swapped(GRIDS[grid], v).join()) ?? null;

function swapped(places: number[], v: number): number[] {
  const next = [...places];
  [next[v - 1], next[v]] = [next[v], next[v - 1]];
  return next;
}
