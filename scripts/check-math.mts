/**
 * Checks the mathematics the site shows against independent computations.
 *
 *     npm run check:math
 *
 * Every map is compared with plain repeated multiplication, every picture is
 * checked for lost or overlapping vertices, the theorems the pages quote are
 * tested on many moduli, the 169 grids are counted and every trade between them
 * is tried, the browser's formulas and its least-squares fit are compared with
 * the originals they stand for, and the simulations with what theory says.
 */
import { readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { applyMap, buildGraph, drawGraph, gcd, loopCounts, orbitOf, powMod, split } from "../lib/powermap.ts";
import { driftingField, endsOf, gaussian, reachAt, sampleLines, sampleTarget, sizeAt, STEPS, type Kernel, type Line } from "../lib/drifting.ts";
import { FIRST, GRIDS, SIDE, WALK, WAYS, trade } from "../lib/fillings.ts";
import { fitFrom, misfit } from "../lib/fit.ts";
import { MOVES, OPTION, callPrice, grover, keptLines, partWay, rung, sayKept, type Matrix } from "../lib/pictures.ts";

/* The simulations import each other the way a bundler reads it, without file endings. */
registerHooks({
  resolve(name, context, next) {
    try {
      return next(name, context);
    } catch (error) {
      if (name.startsWith(".")) return next(`${name}.ts`, context);
      throw error;
    }
  },
  load: (url, context, next) => next(url, url.endsWith(".json") ? { ...context, importAttributes: { type: "json" } } : context),
});

const figures = JSON.parse(readFileSync(new URL("../lib/figure-data.json", import.meta.url), "utf8"));

let checks = 0;
const same = (a: unknown, b: unknown, what: string) => {
  checks++;
  if (JSON.stringify(a) !== JSON.stringify(b))
    throw new Error(`${what}: got ${JSON.stringify(a)}, expected ${JSON.stringify(b)}`);
};
const ok = (condition: boolean, what: string) => {
  checks++;
  if (!condition) throw new Error(what);
};
/** Random numbers that are the same in every run: Marsaglia's xorshift. */
const seeded = (seed: number) => {
  let v = seed * 2654435761;
  return () => {
    v ^= v << 13;
    v ^= v >>> 17;
    v ^= v << 5;
    return (v >>> 0) / 2 ** 32;
  };
};
const slowly = (k: number, n: number, m: number, x: number) => {
  let r = 1 % m;
  for (let i = 0; i < n; i++) r = (r * x) % m;
  return (r * k) % m;
};

/* 1. The map, the loops and the drawing. */
for (const m of [2, 3, 7, 8, 11, 15, 16, 21, 27, 36, 41, 45, 60, 64, 73, 80, 89, 96, 97, 113, 120])
  for (let n = 1; n <= 9; n++)
    for (const k of [1, 2, 3, 5, 6, 12]) {
      if (k >= m) continue;
      const at = `${k}x^${n} mod ${m}`;
      const g = buildGraph({ k, n, m });
      for (let x = 0; x < m; x++) {
        same(g.next[x], slowly(k, n, m, x), `${at} at ${x}`);
        const o = orbitOf(g.next, x);
        let v = x;
        for (let i = 0; i < o.tail; i++) v = slowly(k, n, m, v);
        let w = v;
        for (let i = 0; i < o.period; i++) w = slowly(k, n, m, w);
        ok(w === v && g.depth[x] === o.tail && g.depth[v] === 0, `${at}: orbit of ${x}`);
      }
      const d = drawGraph(g, 720, 700);
      let closest = Infinity;
      for (let a = 0; a < m; a++) {
        const [x, y] = d.points[a];
        ok(x > 0 && y > 0 && x < 720 && y < 700, `${at}: ${a} is outside the picture`);
        for (let b = a + 1; b < m; b++)
          closest = Math.min(closest, Math.hypot(x - d.points[b][0], y - d.points[b][1]));
      }
      ok(m < 2 || closest > 2.2 * d.node, `${at}: vertices overlap`);
    }

/* 2. What the pages say about the map. */
const shape = (v: number, children: number[][]): string =>
  `(${children[v].map((u) => shape(u, children)).sort().join("")})`;
for (let m = 2; m <= 90; m++)
  for (let n = 2; n <= 5; n++) {
    const trees = new Set<string>();
    for (let k = 1; k < m; k++) {
      if (gcd(k, m) !== 1) continue;
      const g = buildGraph({ k, n, m });
      for (const loop of g.loops) for (const v of loop) if (gcd(v, m) === 1) trees.add(shape(v, g.children));
    }
    ok(trees.size <= 1, `units mod ${m}, n = ${n}: the trees differ`);
  }
const unitLoops = (k: number, n: number, m: number) =>
  loopCounts(buildGraph({ k, n, m }).loops.filter((l) => gcd(l[0], m) === 1));
same(unitLoops(1, 5, 41), [[1, 4], [2, 2]], "x^5 mod 41");
same(unitLoops(2, 5, 41), [[4, 2]], "2x^5 mod 41");
same(unitLoops(3, 5, 41), [[8, 1]], "3x^5 mod 41");
same(orbitOf(buildGraph({ k: 1, n: 2, m: 89 }).next, 3).path.slice(0, 5), [3, 9, 81, 64, 2], "3 under x^2 mod 89");
same(orbitOf(buildGraph({ k: 7, n: 1, m: 15 }).next, 1).path, [1, 7, 4, 13], "powers of 7 mod 15");
// A unit is on a loop exactly when its logarithm is a multiple of the part of
// p − 1 that shares its primes with n.
for (const [p, g] of [[89, 3], [73, 5], [41, 6], [113, 3], [61, 2], [97, 5]])
  for (let n = 2; n <= 6; n++) {
    let shared = 1;
    let rest = p - 1;
    for (let d = gcd(rest, n); d > 1; d = gcd(rest, n)) {
      rest /= d;
      shared *= d;
    }
    const graph = buildGraph({ k: 1, n, m: p });
    let x = 1;
    for (let v = 0; v < p - 1; v++) {
      ok((graph.depth[x] === 0) === (v % shared === 0), `log test, p = ${p}, n = ${n}, x = ${x}`);
      x = applyMap({ k: g, n: 1, m: p }, x);
    }
    ok(x === 1, `${g} is not a primitive root mod ${p}`);
  }

/* 3. The numbers quoted in the essay. */
{
  const squares = orbitOf(buildGraph({ k: 1, n: 2, m: 89 }).next, 3);
  same(squares.path, [3, 9, 81, 64, 2, 4, 16, 78, 32, 45, 67, 39, 8], "the path from 3 mod 89");
  same([squares.tail, squares.period], [3, 10], "three steps in, then a loop of ten");

  const powers = Array.from({ length: 41 }, (_, v) => powMod(6, v, 41));
  same(powers.slice(0, 6), [1, 6, 36, 11, 25, 27], "powers of 6 mod 41");
  same([new Set(powers.slice(0, 40)).size, powers[40]], [40, 1], "6 is a primitive root mod 41");
  for (let v = 0; v < 40; v++) same((powers[v] * powers[v]) % 41, powers[(2 * v) % 40], `the logarithm ${v} doubles`);

  // p − 1 = trees × loops, for every prime and power the slider offers.
  for (let p = 5; p <= 113; p++) {
    if (Array.from({ length: p - 2 }, (_, i) => i + 2).some((d) => p % d === 0)) continue;
    for (const n of [2, 3, 5]) {
      const { trees, loops } = split(p - 1, n);
      const g = buildGraph({ k: 1, n, m: p });
      const on = g.depth.filter((d, x) => x > 0 && d === 0).length;
      same([trees * loops, on], [p - 1, loops], `x^${n} mod ${p}: the split`);
      const size = (v: number): number => 1 + g.children[v].reduce((s, u) => s + size(u), 0);
      for (const loop of g.loops) for (const v of loop) if (v > 0) same(size(v), trees, `x^${n} mod ${p}: tree at ${v}`);
      if (n === 2) ok(on <= (p - 1) / 2, `squares mod ${p}: more than half on loops`);
      if (n === 3 && (p - 1) % 3) same(on, p - 1, `cubes mod ${p} have no trees`);
    }
  }
  same(split(88, 2), { trees: 8, loops: 11 }, "88 = 8 x 11");
  same(split(16, 2), { trees: 16, loops: 1 }, "16 is all twos");
  same(split(82, 2), { trees: 2, loops: 41 }, "82 = 2 x 41");
  same(Math.max(...buildGraph({ k: 1, n: 2, m: 89 }).depth), 3, "trees mod 89 are three deep");

  for (let k = 1; k < 41; k++)
    same(buildGraph({ k, n: 5, m: 41 }).depth.filter((d, x) => x > 0 && d === 0).length, 8, `${k}x^5 mod 41`);

  const g27 = buildGraph({ k: 2, n: 2, m: 27 });
  same(orbitOf(g27.next, 3).path, [3, 18, 0], "3 goes to 18, then 0");
  same(g27.depth.filter((d, x) => x % 3 > 0 && d === 0).length, 9, "nine of the 18 units are on loops");
  for (let x = 0; x < 27; x += 3) same(orbitOf(g27.next, x).path.at(-1), 0, `${x} ends at 0`);

  same([gcd(4 - 1, 15), gcd(4 + 1, 15)], [3, 5], "the factors of 15");

  const last = figures.loops.rows.at(-1);
  const lap = 10 ** (last.exp * last.mean);
  const years = lap / 1e9 / 31557600;
  ok(lap > 1e26 && years > 8.5e9 && years < 9.5e9, `one lap near 10^30: ${years}`);
}

/* 4. The numbers quoted on the work pages. */
{
  const { anneal, steps, kernels } = figures.drifting;
  const late = (y: number[]) => {
    const tail = y.filter((_, i) => steps[i] > 120);
    return tail.reduce((s, v) => s + v, 0) / tail.length;
  };
  same(late(anneal.annealed).toFixed(4), "0.0028", "the shrinking reach");
  same(
    Math.min(...["0.3", "0.7", "1.5"].map((t) => late(anneal[t]))).toFixed(4),
    "0.0043",
    "the best fixed reach"
  );
  ok(Math.max(...kernels.Cauchy) < 0.02, "the Cauchy kernel stays under 0.02");
  // Both numbers are stored to 0.001 mHz, so allow for that. Unrounded, the widest is methanol at 1.025.
  for (const r of figures.nmr.library) ok((r.width - 5e-4) / (r.floor + 5e-4) <= 1.025, `${r.molecule} is within 2.5% of the Cramér-Rao limit`);
  const { J_CH, J_HH, truth } = figures.nmr.methanol;
  same([J_CH.length, J_HH.length], [60, 60], "sixty fits");
  ok(J_CH.every((v: number) => Math.abs(v - truth.J_CH) < 2e-4), "J_CH comes back every time");
  same(figures.nmr.spectra.find((s: { molecule: string }) => s.molecule === "benzene").lines.length, 136, "benzene lines");
}

/* 5. The drifting field against the notebook. */
const fixture = JSON.parse(readFileSync(new URL("./fixtures/drifting.json", import.meta.url), "utf8"));
const x = fixture.x.flat();
const y = fixture.y.flat();
for (const [kernel, field] of Object.entries(fixture.field) as [Kernel, number[][]][]) {
  const mine = driftingField(x, y, x, fixture.tau, kernel);
  field.flat().forEach((v, i) => ok(Math.abs(v - mine[i]) < 1e-8, `${kernel} field, entry ${i}`));
  ok(driftingField(x, x, x, fixture.tau, kernel).every((v) => v === 0), `${kernel}: not zero at equilibrium`);
}
// And against its plain definition, from the shortest reach that the page offers to one far wider than the picture.
{
  const PLAIN: Record<Kernel, (d2: number, tau: number) => number> = {
    Laplacian: (d2, tau) => Math.exp(-Math.sqrt(d2) / tau),
    Gaussian: (d2, tau) => Math.exp(-d2 / tau),
    Cauchy: (d2, tau) => 1 / (1 + d2 / tau),
    "inv-multiquadric": (d2, tau) => 1 / Math.sqrt(1 + d2 / tau),
  };
  const mean = (px: number, py: number, cloud: number[], k: (d2: number) => number) => {
    let [sum, sx, sy] = [0, 0, 0];
    for (let j = 0; j < cloud.length; j += 2) {
      const w = k((px - cloud[j]) ** 2 + (py - cloud[j + 1]) ** 2);
      [sum, sx, sy] = [sum + w, sx + w * cloud[j], sy + w * cloud[j + 1]];
    }
    return [sx / sum, sy / sum];
  };
  for (const kernel of Object.keys(PLAIN) as Kernel[])
    for (const tau of [0.05, 0.3, 3, 100]) {
      const mine = driftingField(x, y, x, tau, kernel);
      let worst = 0;
      for (let i = 0; i < x.length; i += 2) {
        const k = (d2: number) => PLAIN[kernel](d2, tau);
        const [a, b] = [mean(x[i], x[i + 1], y, k), mean(x[i], x[i + 1], x, k)];
        worst = Math.max(worst, Math.abs(a[0] - b[0] - mine[i]), Math.abs(a[1] - b[1] - mine[i + 1]));
      }
      ok(worst < 1e-11, `${kernel} at reach ${tau} differs from its definition by ${worst}`);
    }
}

/* 6. The grids of the second paper. */
{
  // Fill the grid with 1, 2, 3, … in turn. A cell is free once everything that must be smaller is in place.
  const free = (filled: number[], row: number, n: number) => {
    const col = filled[row];
    if (col >= n) return false;
    if (row === 0) return true;
    return filled[row - 1] > Math.min(col + 1, n - 1); // the cell up and to the right, or straight up in the last column
  };
  const count = (n: number) => {
    let states = new Map([["0,0,0,0", 1]]);
    for (let step = 0; step < 4 * n; step++) {
      const after = new Map<string, number>();
      for (const [key, ways] of states) {
        const filled = key.split(",").map(Number);
        for (let row = 0; row < 4; row++) {
          if (!free(filled, row, n)) continue;
          const next = filled.with(row, filled[row] + 1).join();
          after.set(next, (after.get(next) ?? 0) + ways);
        }
      }
      states = after;
    }
    return states.get([n, n, n, n].join());
  };
  WAYS.forEach((ways, i) => same(count(i + 1), ways, `fillings of a 4 x ${i + 1} grid`));
  same([count(7), count(8)], [25097600, 2152061145], "the next two terms of A181198");

  const allowed = (grid: number[]) => {
    const at = (r: number, c: number) => grid[r * SIDE + c];
    for (let r = 0; r < SIDE; r++)
      for (let c = 0; c < SIDE; c++) {
        if (c + 1 < SIDE && at(r, c) >= at(r, c + 1)) return false;
        if (r + 1 < SIDE && at(r, c) >= at(r + 1, c)) return false;
        if (r + 1 < SIDE && c + 1 < SIDE && at(r, c) >= at(r + 1, c + 1)) return false;
        if (r + 1 < SIDE && c > 0 && at(r, c) >= at(r + 1, c - 1)) return false;
      }
    return true;
  };
  const filled = (places: number[]) => {
    const grid = new Array<number>(SIDE * SIDE);
    places.forEach((cell, i) => (grid[cell] = i + 1));
    return grid;
  };
  const known = new Map(GRIDS.map((places, i) => [filled(places).join(), i]));
  same(filled(GRIDS[0]), FIRST, "the first grid is 1, 2, 3, …");
  same([GRIDS.length, known.size], [WAYS[3], WAYS[3]], "every grid has one dot");
  GRIDS.forEach((places, i) => {
    ok(allowed(filled(places)), `grid ${i + 1} breaks the rule`);
    // Two consecutive numbers may trade places exactly when their cells do not touch, not even at a corner.
    for (let v = 1; v < SIDE * SIDE; v++) {
      const [a, b] = [places[v - 1], places[v]];
      const touch = Math.abs((a % SIDE) - (b % SIDE)) <= 1 && Math.abs(Math.floor(a / SIDE) - Math.floor(b / SIDE)) <= 1;
      const other = filled(places).map((n) => (n === v ? v + 1 : n === v + 1 ? v : n));
      same(allowed(other), !touch, `grid ${i + 1}: ${v} and ${v + 1}`);
      same(trade(i, v), touch ? null : known.get(other.join()), `grid ${i + 1}: where trading ${v} and ${v + 1} leads`);
    }
    same([trade(i, 0), trade(i, SIDE * SIDE)], [null, null], "there is no 0 and no 17");
  });
  for (let i = 0; i < WALK.length; i++) same(trade(i, parseInt(WALK[i], 16)), i + 1, `step ${i + 1} of the walk`);
}

/* 7. The pictures under "Also built". */
{
  const near = (a: number, b: number, by: number, what: string) => ok(Math.abs(a - b) < by, `${what}: ${a}, not ${b}`);
  for (const { name, matrix } of MOVES) {
    same(partWay(matrix, 0), [[1, 0], [0, 1]], `${name} starts from the identity`);
    partWay(matrix, 1).flat().forEach((v, i) => near(v, matrix.flat()[i], 1e-12, `${name} ends at its matrix`));
  }
  for (let t = 0; t <= 1; t += 0.05) {
    const [[p, q], [r, s]] = partWay([[0, -1], [1, 0]], t);
    near(p * s - q * r, 1, 1e-12, "a turn keeps areas on the way");
  }

  // The lines that stay put, against a search. A line survives when its image has no part across it, and does not vanish.
  const random = seeded(7);
  const tenths = () => Math.round((random() * 6 - 3) * 10) / 10;
  const matrices = [...MOVES.map((m) => m.matrix), ...Array.from({ length: 400 }, () => [[tenths(), tenths()], [tenths(), tenths()]] as Matrix)];
  for (const matrix of matrices) {
    const [[a, b], [c, d]] = matrix;
    const at = JSON.stringify(matrix);
    const kept = keptLines(matrix);
    if (kept === "all") {
      ok(a === d && !b && !c, `${at} keeps every line`);
      continue;
    }
    for (const { angle, factor } of kept) {
      const [x, y] = [Math.cos((angle * Math.PI) / 180), Math.sin((angle * Math.PI) / 180)];
      near(Math.hypot(a * x + b * y - factor * x, c * x + d * y - factor * y), 0, 1e-6, `${at}: the line at ${angle}°`);
      ok(angle >= 0 && angle < 180, `${at}: an angle of ${angle}°`);
    }
    const across = (i: number) => {
      const [x, y] = [Math.cos(((i + 0.37) * Math.PI) / 7200), Math.sin(((i + 0.37) * Math.PI) / 7200)];
      return (a * x + b * y) * y - (c * x + d * y) * x;
    };
    let found = 0;
    for (let i = 0; i < 7200; i++) if (across(i) * across(i + 1) <= 0) found++;
    const flat = Math.abs(a * d - b * c) < 1e-6 ? 1 : 0; // one line falls into the origin
    const double = Math.abs((a - d) ** 2 / 4 + b * c) < 1e-9; // two lines in one do not change the sign
    if (!double) same(kept.length, found - (found ? flat : 0), `${at}: lines that stay put`);
  }
  const say = (a: number, b: number, c: number, d: number) => sayKept([[a, b], [c, d]]);
  same(MOVES.map(({ matrix }) => sayKept(matrix)), [
    "The orange lines stay put, scaled by 2 and by 1.",
    "Only the orange line stays put.",
    "No line stays put.",
    "The orange lines stay put, scaled by 1 and by −1.",
  ], "the four moves in words");
  same([say(1, 0, 0, 1), say(2, 0, 0, 2), say(1, 2, 2, 4), say(2, 1, 0, 2), say(4, 3, 2.6, 2)], [
    "Nothing has moved yet.",
    "Every line stays put.",
    "The whole plane falls onto one line.",
    "Only the orange line stays put, scaled by 2.",
    "The orange lines stay put, scaled by 6 and by 0.03.",
  ], "special matrices in words");

  // The price against the integral it stands for: the mean payoff over the bell curve, in small steps.
  const mean = (spot: number, years: number) => {
    const { strike, volatility: v, rate: r } = OPTION;
    let sum = 0;
    const step = 0.0005;
    for (let z = -9; z < 9; z += step) {
      const end = spot * Math.exp((r - (v * v) / 2) * years + v * Math.sqrt(years) * (z + step / 2));
      sum += Math.max(end - strike, 0) * Math.exp(-((z + step / 2) ** 2) / 2) * step;
    }
    return (Math.exp(-r * years) * sum) / Math.sqrt(2 * Math.PI);
  };
  near(callPrice(100, 1), 10.4506, 1e-4, "the price Greeks Lab tests against");
  for (const spot of [60, 85, 100, 112, 140])
    for (const days of [1, 30, 180, 365])
      near(callPrice(spot, days / 365), mean(spot, days / 365), 2e-4, `a call at ${spot} with ${days} days left`);
  for (const spot of [60, 100, 140]) same(callPrice(spot, 0), Math.max(spot - 100, 0), "on its last day");

  // The rungs: orthonormal, one more crest each, and energies n + 1/2.
  const [h, wide] = [0.005, 9];
  const over = (f: (x: number) => number) => {
    let sum = 0;
    for (let x = -wide; x <= wide; x += h) sum += f(x) * h;
    return sum;
  };
  for (let n = 0; n < 7; n++) {
    for (let m = 0; m <= n; m++) near(over((x) => rung(n, x) * rung(m, x)), n === m ? 1 : 0, 1e-9, `rungs ${n} and ${m}`);
    const slope = (x: number) => (rung(n, x + 1e-4) - rung(n, x - 1e-4)) / 2e-4;
    near(over((x) => (slope(x) ** 2 + (x * rung(n, x)) ** 2) / 2), n + 0.5, 1e-6, `the energy of rung ${n}`);
    let crossings = 0;
    for (let x = -5; x < 5; x += 0.0137) if (rung(n, x) * rung(n, x + 0.0137) < 0) crossings++;
    same(crossings, n, `rung ${n} crosses zero ${n} times`);
  }

  // Grover's search against sin²((2k + 1)θ), and against the circuit in quantum-algorithms: 32 states, 10110 marked.
  for (const states of [8, 16, 32, 64]) {
    const angle = Math.asin(1 / Math.sqrt(states));
    for (const answer of [0, 5, states - 1])
      grover(states, answer, 9).forEach((p, k) => {
        near(p[answer], Math.sin((2 * k + 1) * angle) ** 2, 1e-12, `Grover among ${states}, round ${k}`);
        near(p.reduce((sum, v) => sum + v, 0), 1, 1e-12, "the chances add up");
        const others = p.filter((_, i) => i !== answer);
        near(Math.max(...others) - Math.min(...others), 0, 1e-12, "all wrong answers are equally likely");
      });
  }
  [0.03125, 0.2583, 0.6024, 0.8969, 0.9992, 0.8596, 0.5459, 0.2099, 0.01445, 0.05417].forEach((p, k) =>
    near(grover(32, 22, 9)[k][22], p, 6e-5, `the circuit after round ${k}`)
  );
}

/* 8. The least-squares fit, against ZULF-Lab in Python: the model at random points, and the answer from 17 first guesses. */
{
  const near = (a: number, b: number, by: number, what: string) => ok(Math.abs(a - b) <= by, `${what}: ${a}, not ${b}`);
  const { points, misfit: wanted, fits } = JSON.parse(readFileSync(new URL("./fixtures/fit.json", import.meta.url), "utf8"));
  points.forEach((p: number[], i: number) => near(misfit(p) / wanted[i], 1, 1e-8, `the misfit at ${p}`));
  for (const { start, numbers, misfit: least, sigma } of fits) {
    const fit = fitFrom(start);
    near(fit.misfit, least, 1e-6, `from ${start}°: how well it fits`);
    fit.numbers.forEach((v, i) => near(v, numbers[i], 2e-3 * sigma[i], `from ${start}°: number ${i}`));
    near(fit.half, 1.96 * sigma[2], 1e-3, `from ${start}°: the error bar`);
    ok(fit.path[0] === start && Math.abs(fit.path[fit.path.length - 1] - fit.angle) < 1e-3, `from ${start}°: the steps lead there`);
  }
  // From any first guess it finds one of the two. The Python code, too, changes sides between 86.25° and 86.5°.
  for (let start = 30; start <= 150; start += 0.25) near(fitFrom(start).angle, start < 86.4 ? 54.443 : 125.557, 0.01, `from ${start}°`);
  near(fitFrom(60).misfit, fitFrom(120).misfit, 1e-6, "both answers fit equally well");
  near(misfit([222.9, 1, 55, 12]), misfit([222.9, 1, 125, 12]), 1e-9, "θ and 180° − θ give one spectrum");
}

/* 9. The shapes that the drifting points learn, and those that a visitor draws: points are spread evenly over them. */
{
  const near = (a: number, b: number, by: number, what: string) => ok(Math.abs(a - b) <= by, `${what}: ${a}, not ${b}`);
  const cloud = sampleLines([[[-3, 0], [3, 0]], [[0, 2], [0, 3], [0, 4]]], 40000, seeded(3), 0.05);
  let [flat, sum, off] = [0, 0, 0];
  for (let i = 0; i < cloud.length; i += 2)
    if (cloud[i + 1] < 1) {
      flat++;
      sum += cloud[i];
      off += cloud[i + 1] ** 2;
    }
  near(flat / 40000, 0.75, 0.01, "three quarters of the length, three quarters of the points");
  near(sum / flat, 0, 0.05, "their middle");
  near(Math.sqrt(off / flat), 0.05, 0.002, "how far they stray");
  same(sampleLines([], 100, seeded(1)).length, 0, "nothing drawn, no points");
  const dot = sampleLines([[[1, 2]]], 500, seeded(1), 0);
  ok(dot.length === 1000 && dot.every((v, i) => v === (i % 2 ? 2 : 1)), "a single dot");

  // They come line after line, and a dot counts as much as a line of 0.6.
  const drawing: Line[] = [[[-3, 0], [2.4, 0]], [[0, 3]], [[1, 4], [1, 4.1]]];
  const ends = endsOf(drawing, 6600);
  same(ends, [5400, 6000, 6600], "where the points of each line end");
  const points = sampleLines(drawing, 6600, seeded(2), 0);
  const whose = Array.from({ length: 6600 }, (_, i) => (points[2 * i + 1] === 0 ? 0 : points[2 * i + 1] === 3 ? 1 : 2));
  same([whose.indexOf(1), whose.indexOf(2)], [5400, 6000], "and there the next line begins");

  // Energy distance: zero only for two clouds that are spread the same way.
  const far = (a: Float64Array, b: Float64Array) => {
    let sum = 0;
    for (let i = 0; i < a.length; i += 2) for (let j = 0; j < b.length; j += 2) sum += Math.hypot(a[i] - b[j], a[i + 1] - b[j + 1]);
    return (4 * sum) / (a.length * b.length);
  };
  const energy = (a: Float64Array, b: Float64Array) => 2 * far(a, b) - far(a, a) - far(b, b);
  /** How far from `a` its loneliest points are, but for one in twenty. */
  const reachOf = (a: Float64Array, b: Float64Array) => {
    const gaps = Array.from({ length: a.length / 2 }, (_, i) => {
      let least = Infinity;
      for (let j = 0; j < b.length; j += 2) least = Math.min(least, Math.hypot(a[2 * i] - b[j], a[2 * i + 1] - b[j + 1]));
      return least;
    });
    return gaps.sort((p, q) => p - q)[Math.floor(0.95 * gaps.length)];
  };
  for (const name of ["spiral", "two moons", "checkerboard", "monogram"] as const) {
    const random = seeded(4);
    const data = sampleTarget(name, 1400, random);
    const fifth = (from: number) => Float64Array.from({ length: 560 }, (_, i) => data[10 * (i >> 1) + 2 * from + (i % 2)]);
    // As many points picked at random are 0.009 to 0.026 away.
    for (let from = 0; from < 5; from++) ok(energy(fifth(from), data) < 0.006, `${name}: every fifth point shows all of it`);
    // The steps of the figure take a small heap of points there.
    const x = Float64Array.from({ length: 840 }, () => 0.24 * gaussian(random));
    for (let step = 0; step < STEPS; step++) {
      const push = driftingField(x, fifth(Math.floor(5 * random())), x, reachAt(step, 0.3));
      for (let i = 0; i < x.length; i++) x[i] += sizeAt(step) * push[i];
    }
    ok(energy(x, data) < 0.004, `${name}: ${STEPS} steps end ${energy(x, data)} away`);
    ok(reachOf(data, x) < 0.3, `${name}: a part of it stays empty, ${reachOf(data, x)}`);
    ok(reachOf(x, data) < 0.2, `${name}: points stay outside, ${reachOf(x, data)}`);
  }
  same([reachAt(0, 0.3), sizeAt(0)], [3, 1], "the first step");
  near(reachAt(STEPS, 0.3), 0.3, 1e-12, "the last reach");
  same(sizeAt(STEPS), 0, "and then they rest");
}

/* 10. The simulations. Those that run on the graphics card were compared with the Python they come from when they were ported. */
{
  const near = (a: number, b: number, by: number, what: string) => ok(Math.abs(a - b) <= by, `${what}: ${a}, not ${b}`);
  const { dice } = await import("../lib/sims/engine.ts");

  // Percolation: clusters against a flood fill, and the share at which they span.
  const { Grid } = await import("../lib/sims/percolation.ts");
  for (const share of [0.3, 0.55, 0.6, 0.8]) {
    const [nx, ny] = [61, 47];
    const g = new Grid(nx, ny, dice(Math.round(share * 1000)));
    g.fill(share);
    const seen = new Uint8Array(nx * ny);
    let [largest, through] = [0, false];
    for (let start = 0; start < nx * ny; start++) {
      ok(g.full[start] === (g.draw[start] < share ? 1 : 0), "a cell is full when its number is below the share");
      if (!g.full[start] || seen[start]) continue;
      const cluster = [start];
      seen[start] = 1;
      for (let k = 0; k < cluster.length; k++) {
        const i = cluster[k];
        const by = [i % nx ? i - 1 : -1, (i + 1) % nx ? i + 1 : -1, i - nx, i + nx];
        for (const j of by)
          if (j >= 0 && j < nx * ny && g.full[j] && !seen[j]) {
            seen[j] = 1;
            cluster.push(j);
          }
      }
      ok(cluster.every((i) => g.root[i] === g.root[start] && g.size[g.root[i]] === cluster.length), "a cluster is a cluster");
      const spans = cluster.some((i) => i < nx) && cluster.some((i) => i >= nx * (ny - 1));
      ok(cluster.every((i) => g.depth[i] >= 0 === spans), "only clusters that span are lit");
      largest = Math.max(largest, cluster.length);
      through ||= spans;
    }
    same([g.largest, g.through], [largest, through], `percolation at ${share}`);
  }
  const spans = Array.from({ length: 31 }, (_, s) => {
    const g = new Grid(200, 200, dice(1000 + s));
    let [low, high] = [0.5, 0.7];
    for (let k = 0; k < 9; k++) {
      const middle = (low + high) / 2;
      g.fill(middle);
      if (g.through) high = middle;
      else low = middle;
    }
    return high;
  }).sort((a, b) => a - b);
  near(spans[15], 0.5927, 0.006, "the share at which half of the square grids span");

  // The Ising model: Onsager's energy and Yang's magnetization, with either move, and the net that reads it.
  const { CRITICAL, Spins, Net } = await import("../lib/sims/ising.ts");
  near(CRITICAL, 2.269185, 1e-6, "the critical temperature");
  const net = new Net();
  const exact = (t: number) => {
    const k = (2 * Math.sinh(2 / t)) / Math.cosh(2 / t) ** 2;
    let [a, g] = [1, Math.sqrt(1 - k * k)]; // the complete elliptic integral, by arithmetic and geometric means
    while (Math.abs(a - g) > 1e-14) [a, g] = [(a + g) / 2, Math.sqrt(a * g)];
    return -(1 / Math.tanh(2 / t)) * (1 + (2 / Math.PI) * (2 * Math.tanh(2 / t) ** 2 - 1) * (Math.PI / (2 * a)));
  };
  const visit = (t: number, move: "sweep" | "flip", many: number) => {
    const spins = new Spins(64, 64, dice(77));
    for (let i = 0; i < 80; i++) {
      spins.flip(Math.floor(spins.random() * 4096), t);
      spins.sweep(t);
    }
    let [energy, size, wild] = [0, 0, 0];
    for (let i = 0; i < many; i++) {
      if (move === "sweep") spins.sweep(t);
      else for (let k = 0; k < 6; k++) spins.flip(Math.floor(spins.random() * 4096), t);
      const { s, nx } = spins;
      for (let j = 0; j < 4096; j++) energy -= s[j] * (s[j % nx ? j - 1 : j + nx - 1] + s[(j + nx) % 4096]);
      size += Math.abs(spins.magnetization);
      if (i % 10 === 0) wild += net.disorder(spins) / Math.ceil(many / 10);
    }
    return { energy: energy / 4096 / many, size: size / many, wild };
  };
  for (const t of [1.5, 2, 2.6, 3.2])
    for (const move of ["sweep", "flip"] as const) {
      const { energy, size, wild } = visit(t, move, 500);
      near(energy, exact(t), 0.02, `energy at T = ${t} by ${move}`);
      if (t < CRITICAL) near(size, (1 - Math.sinh(2 / t) ** -4) ** 0.125, 0.012, `magnetization at T = ${t} by ${move}`);
      ok(t < CRITICAL ? wild < 0.12 : wild > 0.88, `what the net sees at T = ${t}: ${wild}`);
    }
  ok(visit(2.15, "flip", 400).wild < 0.5 && visit(2.4, "flip", 400).wild > 0.5, "the net changes its mind near the critical temperature");

  // The kicked rotor.
  const { orbit, starts } = await import("../lib/sims/kicked.ts");
  const free = orbit(1, 0.5, 0, 50);
  near(free.angle[50], (1 + 25) % (2 * Math.PI), 1e-9, "without kicks the rotor just turns");
  const kicked = orbit(2.4, 0.3, 0.9, 400);
  for (let n = 0; n < 400; n++) {
    near(kicked.momentum[n + 1], kicked.momentum[n] + 0.9 * Math.sin(kicked.angle[n]), 1e-12, "a kick");
    near(Math.cos(kicked.angle[n + 1]), Math.cos(kicked.angle[n] + kicked.momentum[n + 1]), 1e-9, "a turn");
  }
  const reach = (force: number) => {
    const { angle, momentum } = starts(20);
    return Math.max(...[...angle].map((a, i) => {
      const { momentum: p } = orbit(a, momentum[i], force, 4000);
      return Math.max(...p.map((v) => Math.abs(v - momentum[i])));
    }));
  };
  ok(reach(0.9) < 2 * Math.PI, "below K = 0.97 no orbit gets a full turn faster");
  ok(reach(1.6) > 6 * Math.PI, "well above it, some gain without limit");
  ok(orbit(Math.PI, 0.4, 0.97, 4000).spread < 0.01 && orbit(0.01, 0, 2, 4000).spread > 0.1, "rings and chaos are told apart");

  // Three stars on the figure eight.
  const { EIGHT, PERIOD, TICK, energy, next, parted } = await import("../lib/sims/bodies.ts");
  let stars = EIGHT.slice();
  near(energy(stars, [1, 1, 1]), -1.287146, 1e-5, "the energy of the figure eight");
  for (let i = 0; i < 1200; i++) stars = next(stars, [1, 1, 1]);
  near(1200 * TICK, PERIOD, 1e-12, "a lap");
  stars.forEach((v, i) => near(v, EIGHT[i], 2e-3, `after one lap, number ${i} is back`));
  const pushed = EIGHT.slice();
  pushed[0] += 0.3;
  const before = energy(pushed, [1, 1, 1]);
  let wild = pushed;
  for (let i = 0; i < 6000; i++) wild = next(wild, [1, 1, 1]);
  near(energy(wild, [1, 1, 1]), before, 0.02, "energy is kept through close encounters");
  ok(!parted(EIGHT, [1, 1, 1]), "nobody leaves the figure eight");
  ok(parted(Float64Array.from([0, 0, 1, 0, 0, 30, 0, -0.7, 0, 0.7, 0, 2]), [1, 1, 1]), "a star that is off for good");

  // Tunneling: what gets through, against the exact answer for the same packet.
  const { Wave, through, throughPacket } = await import("../lib/sims/tunneling.ts");
  near(through(2, 3, 1), 1 / (1 + (9 * Math.sinh(Math.SQRT2) ** 2) / 8), 1e-12, "a plane wave");
  near(through(3 - 1e-7, 3, 1), through(3, 3, 1), 1e-5, "at the top of the barrier");
  for (const [e, height, width] of [[2, 3, 1], [4, 3, 1], [2, 6, 0.4]]) {
    const wave = new Wave();
    wave.barrier(height, width);
    wave.send(-25, e, 3);
    for (let i = 0; i < 6000 && wave.gone.left + wave.gone.right < 0.99; i++) wave.step();
    const { left, inside, right } = wave.shares(width);
    near(left + inside + right, 1, 1e-6, "nothing is lost");
    near(right, throughPacket(e, 3, height, width), 0.004, `through a barrier of ${height} by ${width} at energy ${e}`);
  }

  // The double pendulum, against pendulum/flip.py: two angles, and the seconds until it flips.
  const { swing, timeToFlip } = await import("../lib/sims/pendulum.ts");
  const flips: [number, number, [number, number, number | null][]][] = [
    [1, 1, [[2.95, -2.6, 1.98], [1.87, -2.02, 1.36], [2.3, 0.27, 1.66], [3, -0.81, 0.33], [-2, 0.67, 2.7], [1.27, 2.75, 4.15], [1.03, -2.27, null], [0.67, -0.77, null]]],
    [2.5, 0.6, [[2.72, 0.51, 1.47], [-1.44, 2.66, 0.35], [2.38, -0.73, 1.51], [1.99, -1.39, 5.27], [-0.93, -1.71, null], [1.19, 1.68, null]]],
  ];
  for (const [weight, arm, rows] of flips)
    for (const [a, b, wanted] of rows) {
      const got = timeToFlip(a, b, weight, arm, 8);
      same(got === null ? null : got.toFixed(2), wanted === null ? null : wanted.toFixed(2), `from ${a}, ${b}`);
    }
  let state = swing([1, 2, 0, 0], 1, 1);
  const height = ([a, b, u, v]: number[]) => u * u + v * v / 2 + u * v * Math.cos(a - b) - 9.81 * (2 * Math.cos(a) + Math.cos(b));
  const first = height([1, 2, 0, 0]);
  for (let i = 0; i < 1000; i++) state = swing(state, 1, 1);
  near(height(state), first, 1e-3, "the pendulum keeps its energy");

  // The camera of the ray tracer.
  const { camera } = await import("../lib/sims/raytracer.ts");
  const { eye, ahead, right, above } = camera(0.7, 0.3, 8, 2, 0.6);
  const dot = (a: number[], b: number[]) => a.reduce((sum, v, i) => sum + v * b[i], 0);
  near(dot(ahead, right) ** 2 + dot(ahead, above) ** 2 + dot(right, above) ** 2, 0, 1e-20, "its axes are square to each other");
  near(Math.hypot(...right) / Math.hypot(...above), 2, 1e-12, "its picture is as wide as asked");
  [0.1, 0.72, -5.9].forEach((v, i) => near(eye[i] + 8 * ahead[i], v, 1e-12, "it looks at the middle of the scene"));
}

console.log(`${checks.toLocaleString("en-US")} checks passed.`);
