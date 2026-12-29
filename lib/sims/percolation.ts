/**
 * A square grid filled at random, ported from
 * github.com/Wei-Chen-7/percolation. Every cell draws a number once and is full
 * when that number is below the share asked for, so the slider fills and
 * empties one and the same grid. Union-find sorts the full cells into clusters.
 */

import { clamp, dice, ease, type Make } from "./engine";
import { EMBER, HOT, rgb, silver } from "./ramp";

export class Grid {
  readonly nx: number;
  readonly ny: number;
  readonly draw: Float64Array;
  readonly full: Uint8Array;
  /** One cell that stands for the whole cluster, -1 for an empty cell. */
  readonly root: Int32Array;
  /** Cells in the cluster, kept at its root. */
  readonly size: Int32Array;
  /** Steps from the top edge, for the clusters that reach the bottom one. -1 elsewhere. */
  readonly depth: Int32Array;
  /** Does one cluster join the top edge to the bottom edge? */
  through = false;
  largest = 0;
  deepest = 0;
  private queue: Int32Array;

  constructor(nx: number, ny: number, random: () => number) {
    [this.nx, this.ny] = [nx, ny];
    const n = nx * ny;
    this.draw = Float64Array.from({ length: n }, random);
    this.full = new Uint8Array(n);
    [this.root, this.size, this.depth, this.queue] = [0, 0, 0, 0].map(() => new Int32Array(n));
  }

  private find(i: number): number {
    const { root } = this;
    while (root[i] !== i) i = root[i] = root[root[i]];
    return i;
  }

  private join(a: number, b: number) {
    const { root, size } = this;
    [a, b] = [this.find(a), this.find(b)];
    if (a === b) return;
    if (size[a] < size[b]) [a, b] = [b, a];
    root[b] = a;
    size[a] += size[b];
  }

  fill(share: number) {
    const { nx, ny, draw, full, root, size, depth, queue } = this;
    const n = nx * ny;
    this.largest = this.deepest = 0;
    for (let i = 0; i < n; i++) {
      full[i] = draw[i] < share ? 1 : 0;
      root[i] = full[i] ? i : -1;
      size[i] = full[i];
      depth[i] = -1;
    }
    for (let i = 0; i < n; i++) {
      if (!full[i]) continue;
      if (i % nx && full[i - 1]) this.join(i, i - 1);
      if (i >= nx && full[i - nx]) this.join(i, i - nx);
    }
    for (let i = 0; i < n; i++)
      if (full[i]) {
        root[i] = this.find(i);
        this.largest = Math.max(this.largest, size[root[i]]);
      }

    // Which clusters touch both edges, and how far down from the top is each of their cells?
    const low = new Set<number>();
    for (let i = n - nx; i < n; i++) if (full[i]) low.add(root[i]);
    let [head, tail] = [0, 0];
    for (let i = 0; i < nx; i++)
      if (full[i] && low.has(root[i])) {
        depth[i] = 0;
        queue[tail++] = i;
      }
    while (head < tail) {
      const i = queue[head++];
      const next = depth[i] + 1;
      this.deepest = depth[i];
      const visit = (j: number) => {
        if (full[j] && depth[j] < 0) {
          depth[j] = next;
          queue[tail++] = j;
        }
      };
      if (i % nx) visit(i - 1);
      if ((i + 1) % nx) visit(i + 1);
      if (i >= nx) visit(i - nx);
      if (i < n - nx) visit(i + nx);
    }
    this.through = tail > 0;
  }
}

const make: Make = (stage, settings) => {
  const { ink } = stage;
  const small = document.createElement("canvas"); // one pixel to a cell
  const pen = small.getContext("2d")!;
  const greys = silver();
  const [ember, hot] = [rgb(EMBER), rgb(HOT)];
  let grid: Grid;
  let image: ImageData;
  let [tone, heat] = [new Float32Array(0), new Float32Array(0)]; // of each cell, on its way to where it should be
  let cell = 5;
  let share = settings.share;
  let seed = 11;
  let front = 0; // how far down the ember has run
  let stale = true; // the clusters have to be counted again
  let pointed = -1; // the cell under the pointer
  let last: [number, number] | null = null;

  const cellAt = (x: number, y: number): [number, number] => [
    clamp(Math.floor(x / cell), 0, grid.nx - 1),
    clamp(Math.floor(y / cell), 0, grid.ny - 1),
  ];
  const paint = (x: number, y: number) => {
    const to = cellAt(x, y);
    const [a, b] = last ?? to;
    const steps = Math.max(1, Math.abs(to[0] - a), Math.abs(to[1] - b));
    for (let s = 0; s <= steps; s++) {
      const [cx, cy] = [Math.round(a + ((to[0] - a) * s) / steps), Math.round(b + ((to[1] - b) * s) / steps)];
      for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const [i, j] = [cx + dx, cy + dy];
        if (i < 0 || j < 0 || i >= grid.nx || j >= grid.ny) continue;
        grid.draw[j * grid.nx + i] = -1; // full, whatever the slider says
      }
    }
    last = to;
    stale = true;
  };

  const fresh = () => {
    grid = new Grid(grid.nx, grid.ny, dice(seed));
    front = 0;
    stale = true;
  };
  const fit = () => {
    cell = stage.width > 700 ? 5 : 4;
    const [nx, ny] = [Math.ceil(stage.width / cell), Math.ceil(stage.height / cell)];
    [small.width, small.height] = [nx, ny];
    image = pen.createImageData(nx, ny);
    tone = new Float32Array(nx * ny);
    heat = new Float32Array(nx * ny);
    grid = new Grid(nx, ny, dice(seed));
    front = 0;
    stale = true;
    pointed = -1;
  };
  fit();

  return {
    fit,
    frame(ms) {
      if (stale) {
        const before = grid.through;
        grid.fill(share);
        if (!grid.through) front = 0;
        else if (!before) front = stage.calm ? 1e9 : 1;
        stale = false;
      }
      if (front) front += (ms / 1000) * Math.max(260, grid.deepest * 0.95);

      const { nx, ny, full, root, size, depth } = grid;
      const n = nx * ny;
      const rise = 0.5 / Math.log10(0.35 * n);
      const chosen = pointed >= 0 ? root[pointed] : -1;
      const go = stage.calm ? 1 : ease(ms, 75);
      const out = image.data;
      let left = 0; // the furthest any cell still has to go
      for (let i = 0; i < n; i++) {
        const lit = chosen >= 0 && root[i] === chosen;
        const reached = front > 0 && depth[i] >= 0 && depth[i] < front;
        const aim = full[i] ? Math.min(0.94, 0.17 + rise * Math.log10(size[root[i]]) + (lit ? 0.3 : 0)) : 0;
        const change = (aim - tone[i]) * go;
        const warm = ((reached ? 1 : 0) - heat[i]) * go;
        tone[i] += change;
        heat[i] += warm;
        left = Math.max(left, Math.abs(aim - tone[i]), Math.abs(warm));
        const at = 4 * Math.round(tone[i] * 1023);
        const h = heat[i];
        // The running edge is white hot, and so is a cluster under the pointer.
        const w = h * Math.max(reached ? 0.9 * Math.max(0, 1 - (front - depth[i]) / 14) : 0, lit ? 0.34 : 0);
        for (let c = 0; c < 3; c++) {
          const warmth = ember[c] + (hot[c] - ember[c]) * w;
          out[4 * i + c] = greys[at + c] + (warmth - greys[at + c]) * h;
        }
        out[4 * i + 3] = 255;
      }
      pen.putImageData(image, 0, 0);
      ink.imageSmoothingEnabled = false;
      ink.drawImage(small, 0, 0, nx * cell, ny * cell);
      return left > 0.004 || (front > 0 && front < grid.deepest + 16);
    },
    set(_, value) {
      share = value;
      stale = true;
    },
    act() {
      seed = (seed * 7919 + 1) | 0;
      fresh();
    },
    press(x, y) {
      last = null;
      paint(x, y);
    },
    drag(x, y) {
      paint(x, y);
      this.hover!([x, y]);
    },
    release() {
      last = null;
    },
    hover(at) {
      if (!at) pointed = -1;
      else {
        const [i, j] = cellAt(...at);
        pointed = j * grid.nx + i;
      }
    },
    hand: () => ({ at: [stage.width / 2, stage.height / 2], keys: "point" }),
    read: () => [
      { value: grid.through ? "Connected" : "Not connected", label: "Top edge to bottom edge" },
      { value: `${grid.largest.toLocaleString("en-US")} cells`, label: "Largest cluster" },
    ],
    dispose() {},
  };
};

export default make;
