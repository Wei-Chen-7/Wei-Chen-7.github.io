/**
 * The least-squares fit from ZULF-Lab, moved into the browser. One spectrum of
 * formic acid at nearly zero field is given; Nelder and Mead's method looks for
 * the coupling, the field, its direction and the decay time that explain it.
 * `npm run check:math` holds this against the results of the Python code.
 */

type Four = [number, number, number, number];

/** The model's numbers: coupling (Hz), field (nT), its angle to the sensor (degrees), decay time (s). */
const LOW: Four = [219.2, 0, 0, 3];
const HIGH: Four = [225.2, 2, 180, 40];
const ANGLE = 2;

const [PROTON, CARBON] = [42.577478, 10.708397]; // Hz per µT
const CENTRE = 222.2; // Hz. The strong lines are given by how far they are from here
const RESOLUTION = 2 / (Math.PI * (LOW[3] + HIGH[3])); // Hz. Lines closer than this are one line
const FAINT = 1e-6;

/** The spectrum: the weak line and how strong it is (log₁₀), three strong lines, how strong they are, and their width. */
const SEEN = [
  0.02676866781853204, -0.2833997672445644, 0.6739986246504461, 0.7001071781171525, 0.726108407626842,
  -1.0162077169112291, -0.9963481868646735, -0.9984354971211727, -1.5974431758159684,
];
const NOISE = [0.001, 0.03, 0.001, 0.001, 0.001, 0.03, 0.03, 0.03, 0.03];
const LEAST = NOISE.reduce((sum, s) => sum + Math.log(s), 4.5 * Math.log(2 * Math.PI));

/* ---------- the model ---------- */

const matrix = new Float64Array(16);
const vectors = new Float64Array(16);
const weights = [PROTON + CARBON, CARBON - PROTON, PROTON - CARBON, -PROTON - CARBON].map((w) => w / 2 / PROTON); // what the sensor sees of ↑↑, ↑↓, ↓↑, ↓↓

/** Turns `matrix` diagonal by Jacobi's method. The columns of `vectors` are then its eigenvectors. */
function diagonalize() {
  const [a, v] = [matrix, vectors];
  v.fill(0);
  v[0] = v[5] = v[10] = v[15] = 1;
  for (let sweep = 0; sweep < 12; sweep++) {
    let off = 0;
    for (let p = 0; p < 3; p++)
      for (let q = p + 1; q < 4; q++) {
        const apq = a[4 * p + q];
        off += apq * apq;
        if (Math.abs(apq) < 1e-15) continue;
        const theta = (a[5 * q] - a[5 * p]) / (2 * apq);
        const t = (theta < 0 ? -1 : 1) / (Math.abs(theta) + Math.sqrt(theta * theta + 1));
        const c = 1 / Math.sqrt(t * t + 1);
        const s = t * c;
        for (let k = 0; k < 4; k++) {
          const [x, y] = [a[4 * k + p], a[4 * k + q]];
          a[4 * k + p] = c * x - s * y;
          a[4 * k + q] = s * x + c * y;
        }
        for (let k = 0; k < 4; k++) {
          const [x, y] = [a[4 * p + k], a[4 * q + k]];
          a[4 * p + k] = c * x - s * y;
          a[4 * q + k] = s * x + c * y;
        }
        for (let k = 0; k < 4; k++) {
          const [x, y] = [v[4 * k + p], v[4 * k + q]];
          v[4 * k + p] = c * x - s * y;
          v[4 * k + q] = s * x + c * y;
        }
      }
    if (off < 1e-26) return;
  }
}

type Peak = { at: number; size: number };

/** The lines of a carbon and a proton with coupling J in a small field, those too close to tell apart taken together. */
export function peaks(J: number, field: number, angle: number): Peak[] {
  const turn = (angle * Math.PI) / 180;
  const [across, along] = [(field * 1e-3 * Math.sin(turn)) / 2, (field * 1e-3 * Math.cos(turn)) / 2];
  const [cx, hx, cz, hz] = [CARBON * across, PROTON * across, CARBON * along, PROTON * along];
  // The energies in Hz, for carbon and proton both up, carbon up, proton up, both down.
  matrix.set([
    J / 4 - cz - hz, -hx, -cx, 0,
    -hx, -J / 4 - cz + hz, J / 2, -cx,
    -cx, J / 2, -J / 4 + cz - hz, -hx,
    0, -cx, -hx, J / 4 + cz + hz,
  ]);
  diagonalize();
  const lines: Peak[] = [];
  for (let n = 0; n < 3; n++)
    for (let m = n + 1; m < 4; m++) {
      let overlap = 0;
      for (let k = 0; k < 4; k++) overlap += vectors[4 * k + n] * weights[k] * vectors[4 * k + m];
      const [at, size] = [Math.abs(matrix[5 * n] - matrix[5 * m]), 2 * overlap * overlap];
      if (at > 1e-12 && size > 1e-12) lines.push({ at, size });
    }
  lines.sort((a, b) => a.at - b.at);
  const merged: Peak[] = [];
  let last = -Infinity;
  for (const { at, size } of lines) {
    const group = merged[merged.length - 1];
    if (at - last <= RESOLUTION) {
      group.at = (group.at * group.size + at * size) / (group.size + size);
      group.size += size;
    } else merged.push({ at, size });
    last = at;
  }
  return merged;
}

const told = new Float64Array(SEEN.length);
/** What the model says the spectrum looks like, in the order of SEEN. */
function describe([J, field, angle, decay]: ArrayLike<number> & Iterable<number>) {
  const all = peaks(J, field, angle);
  const strongest = (some: Peak[], count: number) =>
    (some.length > count ? some.sort((a, b) => b.size - a.size).slice(0, count) : some).sort((a, b) => a.at - b.at);
  const [weak] = strongest(all.filter((p) => p.at < CENTRE / 2), 1);
  const strong = strongest(all.filter((p) => p.at >= CENTRE / 2), 3);
  const log = (p?: Peak) => Math.log10(Math.max(p ? p.size : 0, FAINT));
  told[0] = weak ? weak.at : 0;
  told[1] = log(weak);
  for (let i = 0; i < 3; i++) {
    told[2 + i] = strong[i] ? strong[i].at - CENTRE : 0;
    told[5 + i] = log(strong[i]);
  }
  told[8] = -Math.log10(Math.PI * decay);
}

/** Minus the logarithm of how likely the spectrum is, if these are the true numbers. */
export function misfit(numbers: ArrayLike<number> & Iterable<number>): number {
  describe(numbers);
  let sum = LEAST;
  for (let i = 0; i < SEEN.length; i++) sum += ((SEEN[i] - told[i]) / NOISE[i]) ** 2 / 2;
  return sum;
}

/* ---------- the search ---------- */

const real = (u: ArrayLike<number>): Four =>
  [0, 1, 2, 3].map((i) => LOW[i] + Math.min(1, Math.max(0, u[i])) * (HIGH[i] - LOW[i])) as Four;
/** The search runs in a box of side one. Outside it, the way back leads downhill. */
const cost = (u: ArrayLike<number>) => {
  let out = 0;
  for (let i = 0; i < 4; i++) out += (u[i] - Math.min(1, Math.max(0, u[i]))) ** 2;
  return misfit(real(u)) + 1e6 * out;
};

const [CHI, PSI, SIGMA] = [1 + 2 / 4, 0.75 - 1 / 8, 1 - 1 / 4]; // Nelder and Mead's numbers, as SciPy adapts them to four dimensions
type Corner = { u: number[]; f: number };

/** One run of Nelder and Mead's method. It stops where a further digit would not be seen. */
function descend(from: number[], step: number, fine: number, passed: (corner: Corner) => void): Corner {
  const corner = (u: number[]): Corner => ({ u, f: cost(u) });
  const all = [corner(from), ...from.map((v, i) => corner(from.map((w, j) => (i === j ? v + (v + step <= 1 ? step : -step) : w))))];
  const sort = () => all.sort((a, b) => a.f - b.f);
  sort();
  for (let calls = 5; calls < 2000; ) {
    const [best, worst] = [all[0], all[4]];
    passed(best);
    if (worst.f - best.f <= fine && all.every((c) => c.u.every((v, i) => Math.abs(v - best.u[i]) <= fine))) break;
    const middle = [0, 1, 2, 3].map((i) => (all[0].u[i] + all[1].u[i] + all[2].u[i] + all[3].u[i]) / 4);
    const go = (far: number) => {
      calls++;
      return corner(middle.map((v, i) => v + far * (v - worst.u[i])));
    };
    const mirrored = go(1);
    let next: Corner | null = mirrored;
    if (mirrored.f < best.f) {
      const further = go(CHI);
      if (further.f < mirrored.f) next = further;
    } else if (mirrored.f >= all[3].f) {
      const inside = mirrored.f < worst.f ? go(PSI) : go(-PSI);
      next = (mirrored.f < worst.f ? inside.f <= mirrored.f : inside.f < worst.f) ? inside : null;
    }
    if (next) all[4] = next;
    else {
      calls += 4;
      for (let k = 1; k < 5; k++) all[k] = corner(best.u.map((v, i) => v + SIGMA * (all[k].u[i] - v)));
    }
    sort();
  }
  return all[0];
}

export type Fit = {
  /** The answer, in degrees, and the half width of its 95% error bar. */
  angle: number;
  half: number;
  /** Everything the fit has found, and how well that explains the spectrum. */
  numbers: Four;
  misfit: number;
  /** The best angle after each step of the search. */
  path: number[];
};

/** Fits the spectrum from a first guess of the angle. The other numbers start in the middle of what is possible. */
export function fitFrom(guess: number, fine = 1e-7): Fit {
  let u = [0.5, 0.5, guess / HIGH[ANGLE], 0.5];
  const path = [guess];
  const passed = ({ u: here }: Corner) => {
    const angle = real(here)[ANGLE];
    if (angle !== path[path.length - 1]) path.push(angle);
  };
  let best = cost(u);
  let step = 0.05;
  for (let run = 0; run < 6; run++) {
    const end = descend(u, step, fine, passed);
    const gain = best - end.f;
    u = end.u.map((v) => Math.min(1, Math.max(0, v)));
    best = end.f;
    step *= 0.2;
    if (run && gain < 100 * fine) break;
  }
  const numbers = real(u);
  return { angle: numbers[ANGLE], half: 1.96 * errors(numbers)[ANGLE], numbers, misfit: best, path };
}

/** The error bars that a fit reports, from how sharply the misfit bends at its lowest point. */
function errors(at: Four): number[] {
  const f = (...moves: [number, number][]) => {
    const p = [...at];
    for (const [i, by] of moves) p[i] += by;
    return misfit(p);
  };
  const f0 = f();
  const h = at.map((_, i) => {
    let step = 1e-3 * (HIGH[i] - LOW[i]);
    for (let k = 0; k < 60; k++) {
      const rise = (f([i, step]) + f([i, -step])) / 2 - f0;
      if (rise >= 0.025 && rise <= 10) break;
      step *= rise < 0.025 ? 3 : 1 / 3;
    }
    return step;
  });
  const bend = at.map((_, i) =>
    at.map((_, j) =>
      i === j
        ? (f([i, h[i]]) - 2 * f0 + f([i, -h[i]])) / h[i] ** 2
        : (f([i, h[i]], [j, h[j]]) - f([i, h[i]], [j, -h[j]]) - f([i, -h[i]], [j, h[j]]) + f([i, -h[i]], [j, -h[j]])) / (4 * h[i] * h[j])
    )
  );
  // The variances are the diagonal of the inverse, by Gauss and Jordan's elimination.
  const wide = bend.map((row, i) => [...row, ...row.map((_, j) => (i === j ? 1 : 0))]);
  for (let i = 0; i < 4; i++) {
    const top = wide.slice(i).reduce((a, b) => (Math.abs(b[i]) > Math.abs(a[i]) ? b : a));
    wide.splice(wide.indexOf(top), 1);
    wide.splice(i, 0, top.map((v) => v / top[i]));
    for (let r = 0; r < 4; r++) if (r !== i) wide[r] = wide[r].map((v, c) => v - wide[r][i] * wide[i][c]);
  }
  return wide.map((row, i) => Math.sqrt(row[4 + i]));
}
