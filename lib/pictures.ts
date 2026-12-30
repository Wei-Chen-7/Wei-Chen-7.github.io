/**
 * The mathematics behind the small pictures under "Also built". Pure functions,
 * tested by `npm run check:math`.
 */

/* ---------- Eigen Rush: a matrix moves the plane ---------- */

/** Rows of a 2 × 2 matrix: [[a, b], [c, d]]. */
export type Matrix = [[number, number], [number, number]];

export const MOVES: { name: string; matrix: Matrix }[] = [
  { name: "Stretch", matrix: [[2, 0], [0, 1]] },
  { name: "Shear", matrix: [[1, 1], [0, 1]] },
  { name: "Turn", matrix: [[0, -1], [1, 0]] },
  { name: "Flip", matrix: [[0, 1], [1, 0]] },
];

/** A line through the origin that lands on itself: its angle in degrees, and what lengths on it are scaled by. */
export type Kept = { angle: number; factor: number };

/** The lines that a matrix leaves in place. "all" when it only makes the plane larger or smaller. */
export function keptLines([[a, b], [c, d]]: Matrix): Kept[] | "all" {
  if (Math.max(Math.abs(b), Math.abs(c), Math.abs(a - d)) < 1e-6) return "all";
  const middle = (a + d) / 2;
  const apart = ((a - d) / 2) ** 2 + b * c;
  if (apart < -1e-9) return [];
  const root = Math.sqrt(Math.max(0, apart));
  return (root < 1e-4 ? [middle] : [middle + root, middle - root])
    .filter((factor) => Math.abs(factor) > 1e-6) // that one falls into the origin
    .map((factor) => {
      // The line is at right angles to the rows of the matrix less this factor. One of them may be zero.
      const [p, q] = Math.hypot(a - factor, b) > Math.hypot(c, d - factor) ? [a - factor, b] : [c, d - factor];
      const angle = (Math.atan2(-p, q) * 180) / Math.PI;
      return { angle: Math.abs(((angle % 180) + 180) % 180 - 180) < 1e-6 ? 0 : ((angle % 180) + 180) % 180, factor };
    });
}

/** At most one digit after the point, and none where it would be a zero. Only what is tiny gets more: 0.03, not 0. */
export const brief = (v: number): string =>
  String(Math.round(v * 10) / 10 || (Math.abs(v) > 1e-6 ? Number(v.toPrecision(1)) : 0)).replace("-", "−");

/** What has become of the lines through the origin, in words. */
export function sayKept(matrix: Matrix): string {
  const [[a, b], [c, d]] = matrix;
  const kept = keptLines(matrix);
  if (Math.abs(a * d - b * c) < 1e-6) return "The whole plane falls onto one line.";
  if (kept === "all") return Math.abs(a - 1) < 1e-6 ? "Nothing has moved yet." : "Every line stays put.";
  if (!kept.length) return "No line stays put.";
  const by = kept.map(({ factor }) => `by ${brief(factor)}`).join(" and ");
  if (kept.length > 1) return `The orange lines stay put, scaled ${by}.`;
  return `Only the orange line stays put${brief(kept[0].factor) === "1" ? "" : `, scaled ${by}`}.`;
}

/**
 * The matrix part of the way from the identity to M, on the path the game
 * takes: a turn sweeps round its angle, everything else goes straight.
 */
export function partWay([[a, b], [c, d]]: Matrix, t: number): Matrix {
  const turns = Math.abs(a - d) < 1e-9 && Math.abs(b + c) < 1e-9;
  if (turns) {
    const angle = Math.atan2(c, a) * t;
    const size = Math.hypot(a, c) ** t;
    return [[size * Math.cos(angle), -size * Math.sin(angle)], [size * Math.sin(angle), size * Math.cos(angle)]];
  }
  return [[1 + (a - 1) * t, b * t], [c * t, 1 + (d - 1) * t]];
}

/* ---------- Greeks Lab: the price of a call ---------- */

/** What Greeks Lab opens with: strike 100, volatility 20%, interest 5%. */
export const OPTION = { strike: 100, volatility: 0.2, rate: 0.05 };

/** The standard normal distribution function, by Abramowitz and Stegun 7.1.26. */
function normal(x: number): number {
  const z = Math.abs(x) / Math.SQRT2;
  const t = 1 / (1 + 0.3275911 * z);
  const poly = ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t;
  const erf = 1 - poly * Math.exp(-z * z);
  return 0.5 * (1 + Math.sign(x) * erf);
}

/** Black–Scholes price of a European call, with the time left in years. */
export function callPrice(spot: number, years: number, { strike, volatility, rate } = OPTION): number {
  if (years <= 0) return Math.max(spot - strike, 0);
  const spread = volatility * Math.sqrt(years);
  const d1 = (Math.log(spot / strike) + (rate + volatility ** 2 / 2) * years) / spread;
  return spot * normal(d1) - strike * Math.exp(-rate * years) * normal(d1 - spread);
}

/* ---------- Quantum circuits from scratch: Grover's search ---------- */

/** The chance of reading each state, before the first round and after every one: round, then state. */
export function grover(states: number, answer: number, rounds: number): number[][] {
  let waves = Array.from({ length: states }, () => 1 / Math.sqrt(states));
  const chances = [waves.map((v) => v * v)];
  for (let k = 0; k < rounds; k++) {
    waves[answer] *= -1; // the oracle turns the answer upside down,
    const mean = waves.reduce((sum, v) => sum + v, 0) / states;
    waves = waves.map((v) => 2 * mean - v); // and all are mirrored at their mean
    chances.push(waves.map((v) => v * v));
  }
  return chances;
}

/* ---------- Quantum study tool: the harmonic oscillator ---------- */

/** ψₙ(x) of the harmonic oscillator, with lengths in units of √(ħ/mω). */
export function rung(n: number, x: number): number {
  let below = 0;
  let here = Math.PI ** -0.25 * Math.exp((-x * x) / 2);
  for (let k = 0; k < n; k++) {
    [below, here] = [here, Math.sqrt(2 / (k + 1)) * x * here - Math.sqrt(k / (k + 1)) * below];
  }
  return here;
}
