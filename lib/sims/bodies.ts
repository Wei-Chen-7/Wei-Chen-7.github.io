/**
 * Three stars under their own gravity, ported from
 * github.com/Wei-Chen-7/orbital-mechanics: velocity Verlet, with steps that
 * shorten when two of them come close. The path ahead is worked out first and
 * then travelled, so what is drawn in front of the stars is where they go.
 */

import { clamp, ease, tail, type Make } from "./engine";
import { EMBER, SILVER, WHITE } from "./ramp";

/** The figure eight of Chenciner and Montgomery, with G and all masses 1. */
export const PERIOD = 6.32591398;
const X = [0.97000436, -0.24308753];
const V = [-0.93240737, -0.86473146];
export const EIGHT: State = Float64Array.from([
  X[0], X[1], -X[0], -X[1], 0, 0,
  -V[0] / 2, -V[1] / 2, -V[0] / 2, -V[1] / 2, V[0], V[1],
]);

/** Three places and then three velocities, x before y. */
export type State = Float64Array;
export const TICK = PERIOD / 1200; // time between two states that are kept

const PAIRS = [[0, 1], [0, 2], [1, 2]];

function pull(s: State, mass: number[], a: Float64Array): number {
  a.fill(0);
  let quick = Infinity; // the shortest time in which anything falls together
  for (const [i, j] of PAIRS) {
    const [dx, dy] = [s[2 * j] - s[2 * i], s[2 * j + 1] - s[2 * i + 1]];
    const r2 = dx * dx + dy * dy + 1e-9;
    const f = 1 / (r2 * Math.sqrt(r2));
    a[2 * i] += mass[j] * f * dx;
    a[2 * i + 1] += mass[j] * f * dy;
    a[2 * j] -= mass[i] * f * dx;
    a[2 * j + 1] -= mass[i] * f * dy;
    quick = Math.min(quick, 1 / (f * (mass[i] + mass[j])));
  }
  return Math.sqrt(quick);
}

/** The state one tick later. */
export function next(from: State, mass: number[], tick = TICK): State {
  const s = from.slice();
  const a = new Float64Array(6);
  let quick = pull(s, mass, a);
  for (let left = tick; left > 1e-12; ) {
    const n = Math.min(4000, Math.ceil(left / (0.006 * quick)));
    const dt = left / n;
    for (let i = 0; i < 6; i++) {
      s[6 + i] += 0.5 * dt * a[i];
      s[i] += dt * s[6 + i];
    }
    quick = pull(s, mass, a);
    for (let i = 0; i < 6; i++) s[6 + i] += 0.5 * dt * a[i];
    left -= dt;
  }
  return s;
}

export function energy(s: State, mass: number[]): number {
  let e = 0;
  for (let i = 0; i < 3; i++) e += 0.5 * mass[i] * (s[6 + 2 * i] ** 2 + s[7 + 2 * i] ** 2);
  for (const [i, j] of PAIRS) e -= (mass[i] * mass[j]) / Math.hypot(s[2 * i] - s[2 * j], s[2 * i + 1] - s[2 * j + 1]);
  return e;
}

/** Is one star leaving the other two for good? */
export function parted(s: State, mass: number[]): boolean {
  return [0, 1, 2].some((k) => {
    const [i, j] = [0, 1, 2].filter((o) => o !== k);
    const m = mass[i] + mass[j];
    const rel = [0, 1, 6, 7].map((c) => s[2 * k + c] - (mass[i] * s[2 * i + c] + mass[j] * s[2 * j + c]) / m);
    const far = Math.hypot(rel[0], rel[1]);
    return far > 4 && rel[0] * rel[2] + rel[1] * rel[3] > 0 && (rel[2] ** 2 + rel[3] ** 2) / 2 > (m + mass[k]) / far;
  });
}

const LAPS = 24; // how far ahead it looks for the end
const AHEAD = 1.15; // laps of the way ahead that are drawn
const TAIL = 260; // ticks of the way behind

const make: Make = (stage, settings) => {
  const { ink } = stage;
  const colours = [EMBER, WHITE, SILVER];
  const mass = [settings.mass, 1, 1];
  let way: State[] = [EIGHT.slice()]; // from now on
  let past: State[] = [];
  let ends = 0; // the tick at which a star has left, 0 while that is not known
  let lead = 0; // ticks and a fraction since way[0]
  let held = -1;
  let over = -1;
  let grip: [number, number] = [0, 0];
  let rush = 0; // how fast time runs: it starts gently after a star is let go
  let zoom = 1;
  let still = false;
  const swell = [0, 0, 0];

  const scale = () => Math.min(stage.width / 2.7, stage.height / 1.62) * zoom;
  const middle = (s: State): [number, number] => {
    const m = mass[0] + mass[1] + mass[2];
    return [0, 1].map((c) => (mass[0] * s[c] + mass[1] * s[2 + c] + mass[2] * s[4 + c]) / m) as [number, number];
  };
  const now = (): State => {
    const [a, b] = [way[0], way[1]];
    return b ? a.map((v, i) => v + (b[i] - v) * lead) : a;
  };
  const onStage = (s: State, i: number, about = middle(s)): [number, number] => [
    stage.width / 2 + (s[2 * i] - about[0]) * scale(),
    stage.height / 2 - (s[2 * i + 1] - about[1]) * scale(),
  ];
  const look = (ticks: number) => {
    for (let k = 0; k < ticks && !ends && way.length < LAPS * 1200; k++) {
      way.push(next(way[way.length - 1], mass));
      if (way.length % 40 === 0 && parted(way[way.length - 1], mass)) ends = way.length;
    }
  };
  const again = (from: State) => {
    way = [from.slice()];
    lead = ends = 0;
    still = false;
  };
  const nearest = (x: number, y: number): number => {
    const s = now();
    let [best, close] = [-1, 44];
    for (let i = 0; i < 3; i++) {
      const [a, b] = onStage(s, i);
      const d = Math.hypot(a - x, b - y);
      if (d < close) [best, close] = [i, d];
    }
    return best;
  };

  return {
    fit() {},
    ends: () => ends > 0,
    frame(ms) {
      look(held >= 0 ? 1800 : 420);
      rush = held >= 0 ? 0 : rush + (1 - rush) * ease(ms, 500);
      if (still) rush = 0;
      lead += ((rush * ms) / 1000 / 8) * 1200; // a lap in eight seconds
      while (lead >= 1 && way.length > 1) {
        past.push(way.shift()!);
        if (past.length > TAIL) past.shift();
        if (ends && --ends <= 1) still = true;
        lead--;
      }
      const s = now();
      const about = middle(s);

      // Stand back when they fly apart.
      let far = 0;
      for (const at of [s, way[Math.min(way.length - 1, 300)]])
        for (let i = 0; i < 3; i++) {
          const c = middle(at);
          far = Math.max(far, Math.abs(at[2 * i] - c[0]) / (stage.width / 2), Math.abs(at[2 * i + 1] - c[1]) / (stage.height / 2));
        }
      const fits = clamp((0.86 / far / (scale() / zoom)), 0.3, 1);
      if (held < 0) zoom += (fits - zoom) * ease(ms, 900);

      const { width, height } = stage;
      const k = scale();
      ink.clearRect(0, 0, width, height);
      ink.lineCap = "butt";
      ink.lineJoin = "round";
      const trail = (states: State[], i: number, colour: string, wide: number, alpha: (t: number) => number) => {
        ink.strokeStyle = colour;
        ink.lineWidth = wide;
        const pieces = 26;
        const each = Math.max(1, Math.floor(states.length / pieces));
        for (let p = 0; p + 1 < states.length; p += each) {
          ink.globalAlpha = alpha(p / states.length);
          if (ink.globalAlpha < 0.01) continue;
          ink.beginPath();
          for (let q = p; q <= Math.min(states.length - 1, p + each); q += 2) {
            const c = middle(states[q]);
            ink.lineTo(width / 2 + (states[q][2 * i] - c[0]) * k, height / 2 - (states[q][2 * i + 1] - c[1]) * k);
          }
          ink.stroke();
        }
        ink.globalAlpha = 1;
      };
      const ahead = way.slice(0, Math.round((held >= 0 ? 1.7 : AHEAD) * 1200));
      for (let i = 2; i >= 0; i--) trail(ahead, i, colours[i], 1.5, (t) => (held >= 0 ? 0.75 : 0.34) * (1 - t) ** 1.2);
      if (held < 0)
        for (let i = 2; i >= 0; i--) {
          const states = [...past, s].filter((_, k, all) => (all.length - 1 - k) % 4 === 0);
          const wide = (stage.width > 700 ? 7 : 5.5) * Math.cbrt(mass[i]);
          tail(ink, states.map((state) => onStage(state, i)), wide, colours[i], 0.72);
        }

      for (let i = 2; i >= 0; i--) {
        const [x, y] = onStage(s, i, about);
        swell[i] += ((held === i ? 1 : over === i ? 0.6 : 0) - swell[i]) * ease(ms, 90);
        const r = (stage.width > 700 ? 11 : 9) * Math.cbrt(mass[i]) * (1 + 0.35 * swell[i]);
        const glow = ink.createRadialGradient(x, y, 0, x, y, r * 4.5);
        glow.addColorStop(0, `${colours[i]}66`);
        glow.addColorStop(1, `${colours[i]}00`);
        ink.fillStyle = glow;
        ink.fillRect(x - 60, y - 60, 120, 120);
        ink.fillStyle = colours[i];
        ink.beginPath();
        ink.arc(x, y, r, 0, 2 * Math.PI);
        ink.fill();
        if (swell[i] > 0.02) {
          ink.strokeStyle = colours[i];
          ink.globalAlpha = 0.7 * swell[i];
          ink.lineWidth = 1.5;
          ink.beginPath();
          ink.arc(x, y, r + 9, 0, 2 * Math.PI);
          ink.stroke();
          ink.globalAlpha = 1;
        }
      }
      return !still || swell.some((v) => v > 0.02) || held >= 0;
    },
    set(_, value) {
      mass[0] = value;
      again(now());
    },
    act() {
      mass[0] = 1;
      past = [];
      rush = 0;
      again(EIGHT);
    },
    press(x, y) {
      held = nearest(x, y);
      if (held < 0) return;
      const s = now();
      const [a, b] = onStage(s, held);
      grip = [x - a, y - b];
      past = [];
      again(s);
    },
    drag(x, y) {
      if (held < 0) return;
      const s = way[0].slice();
      const about = middle(s);
      const [a, b] = [clamp(x - grip[0], 12, stage.width - 12), clamp(y - grip[1], 12, stage.height - 12)];
      // The view hangs on the centre of mass, which moves along with the star: aim past it by as much.
      const share = 1 / (1 - mass[held] / (mass[0] + mass[1] + mass[2]));
      s[2 * held] += ((a - stage.width / 2) / scale() + about[0] - s[2 * held]) * share;
      s[2 * held + 1] += ((stage.height / 2 - b) / scale() + about[1] - s[2 * held + 1]) * share;
      again(s);
    },
    release() {
      held = -1;
      rush = 0;
    },
    hover(at) {
      over = at ? nearest(...at) : -1;
    },
    grabs: (x, y) => nearest(x, y) >= 0,
    hand: () => ({ at: onStage(now(), 0), keys: "drag" }),
    read() {
      const laps = (n: number) => `${(n / 1200).toFixed(1)} laps`;
      return [
        {
          value: still ? "Over" : ends ? laps(ends) : `Over ${Math.floor(way.length / 1200)} laps`,
          label: "Until one star is thrown out",
        },
        { value: energy(way[0], mass).toFixed(3).replace("-", "−"), label: "Energy" },
      ];
    },
    dispose() {},
  };
};

export default make;
