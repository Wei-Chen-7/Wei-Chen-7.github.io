/**
 * The drifting field of "Generative Modeling via Drifting" (Deng et al., 2026)
 * in plain TypeScript, ported from Wei's notebook (github.com/Wei-Chen-7/
 * Molab-competition). Points are flat arrays [x0, y0, x1, y1, …].
 * `npm run check:math` compares the field with the notebook's own output.
 */

export type Kernel = "Laplacian" | "Gaussian" | "Cauchy" | "inv-multiquadric";

/* e^−v for v ≥ 0 comes from a table and a short series: Math.exp to 13 digits, in less than half the time. */
const BIT = Math.LN2 / 128;
const POWERS = Float64Array.from({ length: 52 * 128 }, (_, i) => Math.exp(-i * BIT));

/**
 * Adds the mean of a cloud, weighted by the kernel around one place, to two entries of `out`, or takes it away.
 * The loops run a few hundred thousand times for every step. They call no functions, which would take twice as long.
 */
let far = new Float64Array(0);
function addMean(px: number, py: number, cloud: ArrayLike<number>, tau: number, kernel: Kernel, sign: 1 | -1, out: Float64Array, i: number) {
  const count = cloud.length / 2;
  if (far.length < count) far = new Float64Array(count);
  const f = far;
  const straight = kernel === "Laplacian"; // the others go by the square of the distance
  const fades = straight || kernel === "Gaussian";
  const root = kernel === "inv-multiquadric";
  let least = Infinity;
  for (let j = 0; j < count; j++) {
    const dx = px - cloud[2 * j];
    const dy = py - cloud[2 * j + 1];
    const d2 = dx * dx + dy * dy;
    const d = straight ? Math.sqrt(d2) : d2;
    f[j] = d;
    if (d < least) least = d;
  }
  const per = 1 / (tau * BIT);
  let sum = 0;
  let sx = 0;
  let sy = 0;
  for (let j = 0; j < count; j++) {
    let w = 0;
    if (fades) {
      // Only the ratios count. Measured from the nearest point, e^… cannot vanish for all of them.
      const v = (f[j] - least) * per;
      if (v >= POWERS.length) continue; // too far away to matter in double precision
      const k = v | 0;
      const r = (k - v) * BIT;
      w = POWERS[k] * (1 + r * (1 + r * (1 / 2 + r * (1 / 6 + r / 24))));
    } else {
      w = tau / (tau + f[j]);
      if (root) w = Math.sqrt(w);
    }
    sum += w;
    sx += w * cloud[2 * j];
    sy += w * cloud[2 * j + 1];
  }
  out[i] += (sign * sx) / sum;
  out[i + 1] += (sign * sy) / sum;
}

/**
 * V(x) = (kernel-weighted mean of the data) − (the same mean of the samples).
 * The first term pulls towards the data, the second pushes samples apart, and
 * the two cancel exactly when both clouds are the same.
 */
export function driftingField(
  x: ArrayLike<number>,
  data: ArrayLike<number>,
  samples: ArrayLike<number>,
  tau: number,
  kernel: Kernel = "Laplacian",
  out: Float64Array = new Float64Array(x.length)
): Float64Array {
  out.fill(0);
  for (let i = 0; i < x.length; i += 2) {
    addMean(x[i], x[i + 1], data, tau, kernel, 1, out, i);
    addMean(x[i], x[i + 1], samples, tau, kernel, -1, out, i);
  }
  return out;
}

/** So many steps take the points of the figure to any shape. The reach falls from wide to narrow on the way there. */
export const STEPS = 32;
export const LATE = 24; // from this step on the reach stays as it is, and the steps get smaller: the points come to rest gently
const WIDE = 3;
export const reachAt = (step: number, tau: number) => WIDE * (tau / WIDE) ** Math.min(1, step / LATE);
export const sizeAt = (step: number) => Math.min(1, (STEPS - step) / (STEPS - LATE + 1));

/** Small seeded generator (mulberry32), so every visitor sees the same run. */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function gaussian(random: () => number): number {
  return Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());
}

export type Target = "spiral" | "two moons" | "checkerboard" | "monogram";
export type Line = [number, number][];

/**
 * Points from a target distribution, roughly filling the square [−4.5, 4.5]².
 * They come in order along the shape and share it out evenly, so that every
 * fifth of them says as much about it as all of them do.
 */
export function sampleTarget(name: Target, count: number, random: () => number): Float64Array {
  const out = new Float64Array(count * 2);
  const noise = (s: number) => s * gaussian(random);
  if (name === "monogram") return sampleLines(MONOGRAM, count, random);
  for (let i = 0; i < count; i++) {
    const share = (i + random()) / count; // how much of the shape comes before this point
    let x = 0;
    let y = 0;
    if (name === "spiral") {
      const t = Math.sqrt(share) * 3.2 * Math.PI;
      x = 0.4 * t * Math.cos(t) + noise(0.08);
      y = 0.4 * t * Math.sin(t) + noise(0.08);
    } else if (name === "two moons") {
      const top = share < 0.5;
      const t = Math.PI * ((2 * share) % 1);
      x = 2.7 * ((top ? Math.cos(t) : 1 - Math.cos(t)) - 0.5) + noise(0.12);
      y = 2.7 * ((top ? Math.sin(t) : 0.5 - Math.sin(t)) - 0.25) + noise(0.12);
    } else {
      // eight of the sixteen squares of a board, one after the other
      const square = Math.floor(8 * share);
      const row = square >> 1;
      x = 2 * (2 * (square % 2) + (row % 2) + random()) - 4;
      y = 2 * (row + random()) - 4;
    }
    out[2 * i] = x;
    out[2 * i + 1] = y;
  }
  return out;
}

const between = (a: [number, number], b: [number, number]) => Math.hypot(b[0] - a[0], b[1] - a[1]);
export const lengthOf = (line: Line) => line.reduce((sum, to, i) => sum + (i ? between(line[i - 1], to) : 0), 0);
/** What a line counts for: its length, but never less than a dot. Beside a long line nothing would be left of one. */
const worthOf = (line: Line) => Math.max(0.6, lengthOf(line));

/** Points spread evenly along some lines, in order, and a little to their sides. */
export function sampleLines(lines: Line[], count: number, random: () => number, noise = 0.05): Float64Array {
  const pieces: { at: number; worth: number; from: [number, number]; to: [number, number] }[] = [];
  let all = 0;
  for (const line of lines) {
    const long = lengthOf(line);
    line.forEach((to, i) => {
      const from = line[Math.max(0, i - 1)];
      const worth = long ? (between(from, to) / long) * worthOf(line) : worthOf(line) / line.length;
      if (!worth) return;
      pieces.push({ at: all, worth, from, to });
      all += worth;
    });
  }
  const out = new Float64Array(pieces.length ? count * 2 : 0);
  let k = 0;
  for (let i = 0; i < out.length; i += 2) {
    const goal = ((i / 2 + random()) / count) * all;
    while (k < pieces.length - 1 && pieces[k + 1].at <= goal) k++;
    const { at, worth, from, to } = pieces[k];
    const t = (goal - at) / worth;
    out[i] = from[0] + (to[0] - from[0]) * t + noise * gaussian(random);
    out[i + 1] = from[1] + (to[1] - from[1]) * t + noise * gaussian(random);
  }
  return out;
}

/** Where the points of each line end, among so many of them on all the lines. */
export function endsOf(lines: Line[], count: number): number[] {
  const worth = lines.map(worthOf);
  const all = worth.reduce((sum, w) => sum + w, 0);
  let sum = 0;
  return worth.map((w) => Math.round((count * (sum += w)) / all));
}

/** A cubic curve as a row of points. Its four corners are given as x, y, x, y, … */
const cubic = ([ax, ay, bx, by, cx, cy, dx, dy]: number[]): Line =>
  Array.from({ length: 25 }, (_, i) => {
    const [t, u] = [i / 24, 1 - i / 24];
    const mix = (p: number, q: number, r: number, s: number) =>
      u ** 3 * p + 3 * u * u * t * q + 3 * u * t * t * r + t ** 3 * s;
    return [mix(ax, bx, cx, dx), mix(ay, by, cy, dy)];
  });

/** The two strokes of the site's mark, a W in a C, about as large as the other targets. */
const MONOGRAM: Line[] = [
  // The C: a circle of radius 44 about (50, 50), open for 60° on the right.
  Array.from({ length: 91 }, (_, i) => {
    const a = (-30 - (300 * i) / 90) * (Math.PI / 180);
    return [50 + 44 * Math.cos(a), 50 + 44 * Math.sin(a)];
  }),
  // The W: four cubic curves.
  ...[
    [13, 35, 22, 35, 22, 71, 31, 71],
    [31, 71, 40.5, 71, 40.5, 27, 50, 27],
    [50, 27, 59.5, 27, 59.5, 71, 69, 71],
    [69, 71, 78, 71, 78, 35, 87, 35],
  ].map(cubic),
].map((line) => line.map(([x, y]) => [((x - 50) / 50) * 4.3, ((50 - y) / 50) * 4.3] as [number, number]));

/** "hi" as a hand writes it, in one line and a dot. */
export const GREETING: Line[] = [
  [
    [-3.9, -1.65, -2.9, -1.15, -2, 0.75, -2, 2.25],
    [-2, 2.25, -2, 3.3, -2.85, 3.3, -2.85, 2.15],
    [-2.85, 2.15, -2.85, 0.75, -2.85, -1.25, -2.85, -2.65],
    [-2.85, -2.65, -2.85, -1.05, -2.2, 0.05, -1.3, 0.05],
    [-1.3, 0.05, -0.35, 0.05, -0.35, -0.95, -0.35, -1.65],
    [-0.35, -1.65, -0.35, -2.45, 0.1, -2.7, 0.65, -2.35],
    [0.65, -2.35, 1.3, -1.95, 1.75, -0.95, 1.75, -0.05],
    [1.75, -0.05, 1.75, -0.85, 1.75, -1.25, 1.75, -1.65],
    [1.75, -1.65, 1.75, -2.8, 2.7, -2.85, 3.9, -1.65],
  ].flatMap(cubic),
  Array.from({ length: 26 }, (_, i) => [1.75 + 0.1 * Math.cos(i / 2), 1.45 + 0.1 * Math.sin(i / 2)] as [number, number]),
];
