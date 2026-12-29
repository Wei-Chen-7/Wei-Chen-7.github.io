/** What can be turned under each simulation, and where to fetch it. The words are in lib/content.ts. */

import type { Make } from "./engine";

export type Control =
  | {
      kind: "slider";
      id: string;
      label: string;
      min: number;
      max: number;
      step: number;
      start: number;
      show: (value: number) => string;
      /** A value at which something happens. It gets a mark on the track. */
      mark?: number;
    }
  | { kind: "choice"; id: string; label: string; start: number; options: { value: number; label: string }[] }
  | {
      kind: "button";
      id: string;
      label: string;
      /** Only beside this value of another control. */
      only?: [string, number];
      /** Puts the other controls back where they began. */
      resets?: boolean;
    };

export type SimId =
  | "vortex-street"
  | "three-bodies"
  | "percolation"
  | "kicked-rotor"
  | "tunneling"
  | "turing-patterns"
  | "double-pendulum"
  | "ising-model"
  | "ray-tracer";

const plain = (digits: number) => (v: number) => v.toFixed(digits);
const choice = (id: string, label: string, names: string[]): Control => ({
  kind: "choice",
  id,
  label,
  start: 0,
  options: names.map((name, value) => ({ value, label: name })),
});
const slider = (id: string, label: string, [min, max, step]: number[], start: number, show: (v: number) => string, mark?: number): Control => ({
  kind: "slider", id, label, min, max, step, start, show, mark,
});

export const controls: Record<SimId, Control[]> = {
  "vortex-street": [
    slider("wind", "Wind", [0, 200, 1], 90, (v) => (v < 1 ? "none" : `Reynolds number ${v}`)),
    choice("shape", "In the wind", ["Round", "Square", "Wing", "Draw"]),
    { kind: "button", id: "clear", label: "Clear", only: ["shape", 3] },
  ],
  "three-bodies": [
    slider("mass", "Mass of the orange star", [0.5, 2, 0.01], 1, plain(2), 1),
    { kind: "button", id: "again", label: "Back to the figure eight", resets: true },
  ],
  percolation: [
    slider("share", "Full", [0, 1, 0.001], 0.55, (v) => `${(100 * v).toFixed(1)}%`, 0.5927),
    { kind: "button", id: "again", label: "New grid" },
  ],
  "kicked-rotor": [slider("force", "Strength of the kicks", [0, 5, 0.01], 0.97, (v) => `K = ${v.toFixed(2)}`, 0.9716)],
  tunneling: [
    slider("energy", "Energy of the wave", [0.5, 6, 0.05], 2, plain(2)),
    slider("height", "Height of the barrier", [0, 6, 0.05], 3, plain(2)),
    slider("width", "Width of the barrier", [0.2, 3, 0.05], 1, plain(2)),
  ],
  "turing-patterns": [
    choice("kind", "Pattern", ["Cells", "Stripes", "Bubbles", "Waves"]),
    { kind: "button", id: "clear", label: "Clear" },
  ],
  "double-pendulum": [
    slider("weight", "Lower weight", [0.1, 3, 0.05], 1, plain(2)),
    slider("arm", "Lower arm", [0.4, 2, 0.02], 1, plain(2)),
  ],
  "ising-model": [slider("temperature", "Temperature", [0.5, 4, 0.01], 2.27, plain(2), 2.2692)],
  "ray-tracer": [
    choice("middle", "The ball in the middle", ["Mirror", "Glass", "Clay"]),
    slider("bounces", "Bounces", [0, 8, 1], 5, plain(0)),
    slider("lamp", "Lamp", [-2.4, 2.4, 0.02], 0, (v) => `${Math.round((v * 180) / Math.PI)}°`.replace("-", "−")),
  ],
};

/** Each one is fetched when somebody turns to it. */
export const engines: Record<SimId, () => Promise<{ default: Make }>> = {
  "vortex-street": () => import("./vortex"),
  "three-bodies": () => import("./bodies"),
  percolation: () => import("./percolation"),
  "kicked-rotor": () => import("./kicked"),
  tunneling: () => import("./tunneling"),
  "turing-patterns": () => import("./turing"),
  "double-pendulum": () => import("./pendulum"),
  "ising-model": () => import("./ising"),
  "ray-tracer": () => import("./raytracer"),
};
