/**
 * The Ising model, ported from github.com/Wei-Chen-7/ml-ising-phases: spins on a
 * square lattice that wraps round, moved one at a time by the Metropolis rule
 * and, where somebody presses, a whole Wolff cluster at once. The small
 * convolutional net from the same project reads the lattice while it changes.
 */

import { clamp, dice, ease, type Make } from "./engine";
import weights from "./ising-net.json";
import { EMBER, HOT, rgb } from "./ramp";

export const CRITICAL = 2 / Math.log(1 + Math.SQRT2);

export class Spins {
  readonly nx: number;
  readonly ny: number;
  readonly random: () => number;
  readonly s: Int8Array;
  /** For the last cluster: its cells in the order they joined, and in how many steps. */
  readonly order: Int32Array;
  readonly steps: Int32Array;
  private mark: Int32Array;
  private marks = 0;

  constructor(nx: number, ny: number, random: () => number) {
    [this.nx, this.ny, this.random] = [nx, ny, random];
    this.s = Int8Array.from({ length: nx * ny }, () => (random() < 0.5 ? -1 : 1));
    [this.order, this.steps, this.mark] = [0, 0, 0].map(() => new Int32Array(nx * ny));
  }

  /** One Metropolis sweep, first the black cells of the chequerboard and then the white ones. */
  sweep(temperature: number) {
    const { s, nx, ny, random } = this;
    const [four, eight] = [Math.exp(-4 / temperature), Math.exp(-8 / temperature)];
    for (let colour = 0; colour < 2; colour++)
      for (let y = 0; y < ny; y++) {
        const row = y * nx;
        const up = (y ? y - 1 : ny - 1) * nx;
        const down = (y + 1 < ny ? y + 1 : 0) * nx;
        for (let x = (y + colour) & 1; x < nx; x += 2) {
          const i = row + x;
          const around = s[up + x] + s[down + x] + s[row + (x ? x - 1 : nx - 1)] + s[row + (x + 1 < nx ? x + 1 : 0)];
          const h = s[i] * around; // turning this spin over costs 2h
          if (h <= 0 || random() < (h === 2 ? four : eight)) s[i] = -s[i];
        }
      }
  }

  /** Grows a Wolff cluster from one cell and turns it over. Returns how many cells it has. */
  flip(from: number, temperature: number): number {
    const { s, nx, ny, random, order, steps, mark } = this;
    const add = 1 - Math.exp(-2 / temperature);
    const spin = s[from];
    const tag = ++this.marks;
    order[0] = from;
    steps[0] = 0;
    mark[from] = tag;
    let count = 1;
    for (let k = 0; k < count; k++) {
      const i = order[k];
      const [x, y] = [i % nx, Math.floor(i / nx)];
      const near = [
        y * nx + (x + 1 < nx ? x + 1 : 0),
        y * nx + (x ? x - 1 : nx - 1),
        (y + 1 < ny ? y + 1 : 0) * nx + x,
        (y ? y - 1 : ny - 1) * nx + x,
      ];
      for (const j of near)
        if (s[j] === spin && mark[j] !== tag && random() < add) {
          mark[j] = tag;
          steps[count] = steps[k] + 1;
          order[count++] = j;
        }
    }
    for (let k = 0; k < count; k++) s[order[k]] = -spin;
    return count;
  }

  /** Net magnetization, from -1 to 1. */
  get magnetization(): number {
    return this.s.reduce((sum, v) => sum + v, 0) / this.s.length;
  }
}

/** Two layers of 3 by 3 filters, an average over the lattice, and two dense layers, as in ising/cnn.py. */
export class Net {
  private w: typeof weights;
  private seen: Float32Array; // what the first layer makes of each of the 512 ways to set 3 by 3 spins

  constructor(w = weights) {
    this.w = w;
    const many = w.b1.length;
    this.seen = new Float32Array(512 * many);
    for (let pattern = 0; pattern < 512; pattern++)
      for (let f = 0; f < many; f++) {
        let v = w.b1[f];
        for (let c = 0; c < 9; c++) v += w.w1[f][c] * ((pattern >> c) & 1 ? 1 : -1);
        this.seen[pattern * many + f] = Math.max(0, v);
      }
  }

  /** The chance it gives the lattice of being in the disordered phase. Looks at one cell in every stride by stride. */
  disorder({ s, nx, ny }: { s: Int8Array; nx: number; ny: number }, stride = 1): number {
    const { seen, w } = this;
    const many = w.b1.length;
    const wrap = (v: number, n: number) => (v < 0 ? v + n : v >= n ? v - n : v);
    const pattern = (x: number, y: number) => {
      let bits = 0;
      for (let c = 0; c < 9; c++)
        if (s[wrap(y + Math.floor(c / 3) - 1, ny) * nx + wrap(x + (c % 3) - 1, nx)] > 0) bits |= 1 << c;
      return bits;
    };
    const mean = new Float64Array(many);
    const sum = new Float64Array(many);
    let looked = 0;
    for (let y = 0; y < ny; y += stride)
      for (let x = 0; x < nx; x += stride) {
        sum.set(w.b2);
        for (let c = 0; c < 9; c++) {
          const at = many * pattern(wrap(x + (c % 3) - 1, nx), wrap(y + Math.floor(c / 3) - 1, ny));
          for (let g = 0; g < many; g++) {
            const v = seen[at + g];
            if (v) for (let f = 0; f < many; f++) sum[f] += w.w2[f][9 * g + c] * v;
          }
        }
        for (let f = 0; f < many; f++) if (sum[f] > 0) mean[f] += sum[f];
        looked++;
      }
    const hidden = w.b3.map((b, h) => Math.max(0, w.w3[h].reduce((v, a, f) => v + (a * mean[f]) / looked, b)));
    const [ordered, disordered] = w.b4.map((b, o) => w.w4[o].reduce((v, a, h) => v + a * hidden[h], b));
    return 1 / (1 + Math.exp(ordered - disordered));
  }
}

const CELL = 3; // CSS pixels to a spin
const SWEEPS = 30; // in a second

const make: Make = (stage, settings) => {
  const { ink } = stage;
  const small = document.createElement("canvas"); // one pixel to a spin
  const pen = small.getContext("2d")!;
  const net = new Net();
  const [down, up, ember, hot] = ["#0c0c0e", "#85858d", EMBER, HOT].map(rgb);
  let spins: Spins;
  let image: ImageData;
  let [tone, heat] = [new Float32Array(0), new Float32Array(0)];
  let turns = new Float64Array(0); // when the front of a cluster arrives and the turned spin may be seen
  let temperature = settings.temperature;
  let clock = 0;
  let owed = 0;
  let run = 0; // cluster moves still to make before anybody looks
  let before = 0; // when the last cluster was started
  let verdict = 0.5;
  let asked = 0;

  const fit = () => {
    const even = (v: number) => 2 * Math.ceil(v / CELL / 2); // or the chequerboard would not close
    const [nx, ny] = [even(stage.width), even(stage.height)];
    [small.width, small.height] = [nx, ny];
    image = pen.createImageData(nx, ny);
    spins = new Spins(nx, ny, dice(5));
    tone = new Float32Array(nx * ny);
    heat = new Float32Array(nx * ny);
    turns = new Float64Array(nx * ny);
    run = 90;
    asked = -1e9;
  };
  const grow = (x: number, y: number) => {
    const { nx, ny, order, steps } = spins;
    const from = clamp(Math.floor(y / CELL), 0, ny - 1) * nx + clamp(Math.floor(x / CELL), 0, nx - 1);
    if (turns[from]) return;
    const count = spins.flip(from, temperature);
    const pace = stage.calm ? 0 : Math.min(6, 1300 / (steps[count - 1] + 1)); // ms to a step
    for (let k = 0; k < count; k++) turns[order[k]] = clock + 1 + steps[k] * pace;
    before = clock;
  };
  fit();

  return {
    fit,
    ready: () => run <= 0,
    frame(ms) {
      clock += ms;
      for (let k = 0; k < 6 && run > 0; k++, run--) {
        spins.flip(Math.floor(spins.random() * spins.s.length), Math.max(temperature, 0.2));
        spins.sweep(temperature);
      }
      owed = Math.min(3, owed + (ms * SWEEPS) / 1000);
      for (; owed >= 1; owed--) spins.sweep(temperature);
      if (clock - asked > 240) {
        asked = clock;
        verdict = net.disorder(spins, stage.width > 700 ? 4 : 2);
      }

      const { s } = spins;
      const out = image.data;
      const go = stage.calm || run > 0 ? 1 : ease(ms, 80);
      const cool = ease(ms, 380);
      for (let i = 0; i < s.length; i++) {
        if (turns[i]) {
          if (clock >= turns[i]) {
            turns[i] = 0;
            heat[i] = 1;
            tone[i] = s[i] > 0 ? 1 : 0;
          }
        } else tone[i] += ((s[i] > 0 ? 1 : 0) - tone[i]) * go;
        const h = heat[i];
        if (h > 0) heat[i] = h > 0.01 ? h - h * cool : 0;
        const w = h > 0.72 ? (h - 0.72) / 0.28 : 0;
        for (let c = 0; c < 3; c++) {
          const plain = down[c] + (up[c] - down[c]) * tone[i];
          out[4 * i + c] = plain + (ember[c] + (hot[c] - ember[c]) * w - plain) * h;
        }
        out[4 * i + 3] = 255;
      }
      pen.putImageData(image, 0, 0);
      ink.imageSmoothingEnabled = false;
      ink.drawImage(small, 0, 0, small.width * CELL, small.height * CELL);
      return true;
    },
    set(_, value) {
      temperature = value;
      asked = clock - 200;
    },
    press: (x, y) => grow(x, y),
    drag(x, y) {
      if (clock - before > 130) grow(x, y);
    },
    release() {},
    hand: () => ({ at: [stage.width / 2, stage.height / 2], keys: "point" }),
    read() {
      const sure = Math.max(verdict, 1 - verdict);
      return [
        { value: `${verdict > 0.5 ? "Disordered" : "Ordered"}, ${Math.min(99, Math.round(100 * sure))}%`, label: "What the neural net sees" },
        { value: Math.abs(spins.magnetization).toFixed(2), label: "Magnetization" },
      ];
    },
    dispose() {},
  };
};

export default make;
