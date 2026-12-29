/**
 * A wavepacket meeting a barrier, ported from
 * github.com/Wei-Chen-7/schrodinger-solver: the Schrödinger equation by the
 * split-step Fourier method, with the mass and Planck's constant set to 1. What
 * runs off the sides is taken out of the picture and counted.
 */

import { clamp, ease, type Make } from "./engine";
import { EMBER } from "./ramp";

const SIZE = 2048;
const REACH = 60; // the box runs from -REACH to REACH
const STEP = (2 * REACH) / SIZE;
export const DT = 0.01;

/** The fast Fourier transform of 2048 complex numbers, in place. */
class Fourier {
  private n: number;
  private turn: Uint16Array;
  private cos: Float64Array;
  private sin: Float64Array;

  constructor(n: number) {
    this.n = n;
    const bits = Math.log2(n);
    this.turn = Uint16Array.from({ length: n }, (_, i) => {
      let r = 0;
      for (let b = 0; b < bits; b++) if ((i >> b) & 1) r |= 1 << (bits - 1 - b);
      return r;
    });
    this.cos = Float64Array.from({ length: n / 2 }, (_, i) => Math.cos((2 * Math.PI * i) / n));
    this.sin = Float64Array.from({ length: n / 2 }, (_, i) => Math.sin((2 * Math.PI * i) / n));
  }

  /** Forward with way -1 and back with 1. Neither is divided by n. */
  run(re: Float64Array, im: Float64Array, way: 1 | -1) {
    const { n, turn, cos, sin } = this;
    for (let i = 0; i < n; i++) {
      const j = turn[i];
      if (j > i) {
        [re[i], re[j]] = [re[j], re[i]];
        [im[i], im[j]] = [im[j], im[i]];
      }
    }
    for (let half = 1; half < n; half *= 2) {
      const jump = n / (2 * half);
      for (let start = 0; start < n; start += 2 * half)
        for (let k = 0; k < half; k++) {
          const [c, s] = [cos[k * jump], way * sin[k * jump]];
          const [a, b] = [start + k, start + k + half];
          const x = re[b] * c - im[b] * s;
          const y = re[b] * s + im[b] * c;
          re[b] = re[a] - x;
          im[b] = im[a] - y;
          re[a] += x;
          im[a] += y;
        }
    }
  }
}

/** The share of a plane wave of energy e that gets through a barrier of this height and width. */
export function through(e: number, height: number, width: number): number {
  if (e <= 0) return 0;
  if (Math.abs(height - e) < 1e-9) return 1 / (1 + (height * width * width) / 2);
  const k = Math.sqrt(2 * Math.abs(height - e));
  const swing = e < height ? Math.sinh(k * width) : Math.sin(k * width);
  return 1 / (1 + (height * swing) ** 2 / (4 * e * Math.abs(height - e)));
}

/** The same for a whole packet, which is a mixture of energies. */
export function throughPacket(energy: number, width: number, height: number, thick: number): number {
  const k0 = Math.sqrt(2 * energy);
  let [all, passed] = [0, 0];
  for (let k = Math.max(0.005, k0 - 5 / width); k < k0 + 5 / width; k += 0.01 / width) {
    const w = Math.exp(-(((k - k0) * width) ** 2));
    all += w;
    passed += w * through((k * k) / 2, height, thick);
  }
  return passed / all;
}

export class Wave {
  readonly re = new Float64Array(SIZE);
  readonly im = new Float64Array(SIZE);
  /** Probability that has run off each side. */
  gone = { left: 0, right: 0 };
  private fourier = new Fourier(SIZE);
  private free: [Float64Array, Float64Array];
  private half: [Float64Array, Float64Array] = [new Float64Array(SIZE), new Float64Array(SIZE)];
  private damp: boolean;

  static at = (i: number) => -REACH + i * STEP;

  constructor(damp = true) {
    this.damp = damp;
    const k = (i: number) => ((i < SIZE / 2 ? i : i - SIZE) * Math.PI) / REACH;
    this.free = [Math.cos, (v: number) => -Math.sin(v)].map((f) =>
      Float64Array.from({ length: SIZE }, (_, i) => f((k(i) ** 2 * DT) / 2) / SIZE)
    ) as [Float64Array, Float64Array];
    this.barrier(0, 1);
  }

  /** A block as high as this in the middle. Its edges may cut a cell of the grid. */
  barrier(height: number, width: number) {
    for (let i = 0; i < SIZE; i++) {
      const covered = clamp((width / 2 - Math.abs(Wave.at(i))) / STEP + 0.5, 0, 1);
      const angle = (height * covered * DT) / 2;
      this.half[0][i] = Math.cos(angle);
      this.half[1][i] = -Math.sin(angle);
    }
  }

  /** A packet of this mean energy and width, in the middle of x0 and on its way. */
  send(x0: number, energy: number, width: number) {
    const k0 = Math.sqrt(2 * energy) * (x0 < 0 ? 1 : -1);
    let norm = 0;
    for (let i = 0; i < SIZE; i++) {
      const x = Wave.at(i);
      const a = Math.exp(-((x - x0) ** 2) / (2 * width * width));
      this.re[i] = a * Math.cos(k0 * x);
      this.im[i] = a * Math.sin(k0 * x);
      norm += a * a;
    }
    const scale = 1 / Math.sqrt(norm * STEP);
    for (let i = 0; i < SIZE; i++) {
      this.re[i] *= scale;
      this.im[i] *= scale;
    }
    this.gone = { left: 0, right: 0 };
  }

  step() {
    const { re, im, half, free, fourier } = this;
    const turn = ([c, s]: [Float64Array, Float64Array]) => {
      for (let i = 0; i < SIZE; i++) {
        const [a, b] = [re[i], im[i]];
        re[i] = a * c[i] - b * s[i];
        im[i] = a * s[i] + b * c[i];
      }
    };
    turn(half);
    fourier.run(re, im, -1);
    turn(free);
    fourier.run(re, im, 1);
    turn(half);
    if (!this.damp) return;
    for (let i = 0; i < SIZE; i++) {
      const deep = Math.abs(Wave.at(i)) - 47;
      if (deep <= 0) continue;
      const keep = 1 - 0.0009 * deep * deep;
      this.gone[i < SIZE / 2 ? "left" : "right"] += (re[i] ** 2 + im[i] ** 2) * (1 - keep * keep) * STEP;
      re[i] *= keep;
      im[i] *= keep;
    }
  }

  /** Probability on each side of the barrier, with what has run off there, and inside it. */
  shares(width: number): { left: number; inside: number; right: number } {
    const out = { left: this.gone.left, inside: 0, right: this.gone.right };
    for (let i = 0; i < SIZE; i++) {
      const x = Wave.at(i);
      out[x < -width / 2 ? "left" : x > width / 2 ? "right" : "inside"] += (this.re[i] ** 2 + this.im[i] ** 2) * STEP;
    }
    return out;
  }
}

const PACKET = 3; // width of the wavepacket
const TOP = 6; // the highest barrier

const make: Make = (stage, settings) => {
  const { ink } = stage;
  const wave = new Wave();
  let { energy, height, width } = settings;
  let side = -1; // the wave comes from the left
  let from = 0;
  let owed = 0;
  let age = 0; // ms since the wave set out
  let held = false;
  let over = false;
  let lit = 0;
  let grip = 0;
  let expected = 0;
  let share = { left: 1, inside: 0, right: 0 };
  let ahead = 0; // steps to take before anybody looks

  const font = getComputedStyle(document.body).fontFamily;
  /** Has nearly all of it run off the sides? */
  const spent = () => wave.gone.left + wave.gone.right > 0.985;
  const across = () => (stage.width > 700 ? 88 : 56); // units of length on the stage
  const xAt = (x: number) => stage.width / 2 + (x / across()) * stage.width;
  const ground = () => Math.round(stage.height * 0.66);
  const rise = () => stage.height * 0.54; // of the highest barrier
  const yAt = (e: number) => ground() - (e / TOP) * rise();

  const send = (x0 = side * across() * 0.36) => {
    side = x0 < 0 ? -1 : 1;
    from = clamp(Math.abs(x0), 9 + width / 2, 40) * side;
    wave.send(from, energy, PACKET);
    age = owed = 0;
    share = wave.shares(width);
  };
  const barrier = () => {
    wave.barrier(height, width);
    expected = throughPacket(energy, PACKET, height, width);
  };
  const onBarrier = (x: number, y: number) =>
    Math.abs(x - xAt(0)) < Math.max(26, (width / across()) * stage.width * 0.5 + 12) && y > yAt(height) - 30 && y < ground() + 16;

  const fit = () => {
    send();
    if (stage.calm) ahead = Math.round((Math.abs(from) + 11) / Math.sqrt(2 * energy) / DT); // until it has split
  };

  barrier();
  fit();

  return {
    fit,
    ends: () => true,
    ready: () => ahead <= 0,
    frame(ms) {
      for (let k = 0; k < 60 && ahead > 0; k++, ahead--) wave.step();
      if (spent() && !stage.calm) send();
      const rests = spent();
      if (!rests) {
        owed += (ms / 1000) * 3.9;
        for (; owed >= DT; owed -= DT) wave.step();
      }
      age += ms;
      share = wave.shares(width);
      lit += ((held || over ? 1 : 0) - lit) * ease(ms, 90);

      const { width: w, height: h } = stage;
      const base = ground();
      ink.clearRect(0, 0, w, h);

      // The energy of the wave, against the height of the barrier.
      const level = Math.round(yAt(energy)) + 0.5;
      ink.strokeStyle = "#77777e";
      ink.lineWidth = 1;
      ink.setLineDash([2, 6]);
      ink.beginPath();
      ink.moveTo(0, level);
      ink.lineTo(w, level);
      ink.stroke();
      ink.setLineDash([]);
      ink.fillStyle = "#a1a1a8";
      ink.font = `500 13px ${font}`;
      ink.fillText("Energy of the wave", w > 700 ? Math.max(24, (w - 1240) / 2) : 20, level - 9);

      const tall = (h * 0.3) / 0.4337; // the packet starts 0.4337 high
      const points = Math.round(w / 1.5);
      const shape = (f: (i: number) => number) => {
        ink.beginPath();
        for (let p = 0; p <= points; p++) {
          const at = (((p / points - 0.5) * across() + REACH) / STEP);
          const i = Math.floor(at);
          const t = at - i;
          ink.lineTo((p / points) * w, base - tall * (f(i) * (1 - t) + f(i + 1) * t));
        }
      };
      const appear = Math.min(1, age / 350);
      const size = (i: number) => Math.hypot(wave.re[i], wave.im[i]);
      shape((i) => wave.re[i]);
      const grey = ink.createLinearGradient(0, base, 0, h);
      ["#6e6e75", "#6e6e75", "#6e6e7500"].forEach((colour, k) => grey.addColorStop([0, 0.5, 1][k], colour));
      ink.strokeStyle = grey;
      ink.globalAlpha = 0.9 * appear;
      ink.lineWidth = 1.25;
      ink.stroke();
      shape(size);
      ink.strokeStyle = EMBER;
      ink.globalAlpha = appear;
      ink.lineWidth = 2.5;
      ink.stroke();
      ink.lineTo(w, base);
      ink.lineTo(0, base);
      const fill = ink.createLinearGradient(0, base - h * 0.4, 0, base);
      fill.addColorStop(0, "#ff5a1f88");
      fill.addColorStop(1, "#ff5a1f08");
      ink.fillStyle = fill;
      ink.fill();
      ink.globalAlpha = 1;

      const [left, right, top] = [xAt(-width / 2), xAt(width / 2), yAt(height)];
      ink.fillStyle = "#48484d";
      ink.fillRect(0, base, w, 1);
      ink.fillStyle = `rgb(245 245 247 / ${0.16 + 0.12 * lit})`;
      ink.fillRect(left, top, right - left, base - top);
      ink.fillStyle = "#f5f5f7";
      ink.fillRect(left, top, 1.5, base - top);
      ink.fillRect(right - 1.5, top, 1.5, base - top);
      ink.fillRect(left, top, right - left, 2);
      // something to take hold of
      ink.globalAlpha = 0.55 + 0.45 * lit;
      ink.beginPath();
      ink.roundRect(xAt(0) - 17, top - 13, 34, 5, 2.5);
      ink.fill();
      ink.globalAlpha = 1;
      return !rests || !stage.calm || Math.abs((held || over ? 1 : 0) - lit) > 0.01;
    },
    set(name, value) {
      if (name === "energy") energy = value;
      else if (name === "height") height = value;
      else width = value;
      barrier();
      if (name === "energy" || share.right + wave.gone.left > 0.02 || share.inside > 0.02) send();
    },
    press(x, y) {
      held = onBarrier(x, y);
      if (held) grip = y - yAt(height);
      else send(((x - stage.width / 2) / stage.width) * across());
    },
    drag(x, y) {
      if (!held) return;
      height = clamp(Math.round(((ground() - (y - grip)) / rise()) * TOP * 20) / 20, 0, TOP);
      barrier();
      stage.turn("height", height);
    },
    release() {
      held = false;
    },
    hover(at) {
      over = !!at && onBarrier(...at);
    },
    grabs: onBarrier,
    hand: () => ({ at: [xAt(0), yAt(height) - 8], keys: "drag" }),
    read: () => [
      { value: `${(100 * (side < 0 ? share.right : share.left)).toFixed(1)}%`, label: "Got through" },
      { value: `${(100 * expected).toFixed(1)}%`, label: "Exact answer" },
    ],
    dispose() {},
  };
};

export default make;
