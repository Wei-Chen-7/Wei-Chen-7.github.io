/**
 * The picture on the first screen: one loop of a power map drawn as a circle,
 * with the trees that feed it growing outwards. Shared by the page and the
 * share image, so there is no React in here and no import at run time.
 */
import type { Graph } from "./powermap";

export type Bead = {
  v: number;
  /** Steps to the loop; 0 means it is on it. */
  depth: number;
  x: number;
  y: number;
  /** Degrees clockwise from the top. */
  turn: number;
};
export type Halo = { beads: Map<number, Bead>; gap: number };

export const RADIUS = 300;

const r1 = (v: number) => Math.round(v * 10) / 10;

/**
 * Every number of the loop's component, in units where the circle has radius
 * 300. One step of a tree is `across` long towards the sides and `up` long
 * towards the top and bottom, so the trees can fill a wide screen or a tall one.
 */
export function halo(
  graph: Pick<Graph, "children">,
  loop: number[],
  { across, up, gap }: { across: number; up: number; gap: number }
): Halo {
  const beads = new Map<number, Bead>();
  const place = (v: number, depth: number, from: number, to: number) => {
    const turn = (from + to) / 2;
    const a = ((turn - 90) * Math.PI) / 180;
    const [cos, sin] = [Math.cos(a), Math.sin(a)];
    const step = across * cos * cos + up * sin * sin;
    const r = RADIUS + step * depth * (1 - 0.035 * depth);
    beads.set(v, { v, depth, x: r1(r * cos), y: r1(r * sin), turn: r1(((turn % 360) + 360) % 360) });
    const kids = graph.children[v];
    const width = (to - from) / Math.max(1, kids.length);
    kids.forEach((u, i) => place(u, depth + 1, from + i * width, from + (i + 1) * width));
  };
  const width = 360 / loop.length;
  loop.forEach((v, i) => place(v, 0, (i - 0.5) * width, (i + 0.5) * width));
  return { beads, gap };
}

/** The line from a number to its image, stopping short of the digits at both ends. */
export function ray({ beads, gap }: Halo, next: number[], v: number): string {
  const p = beads.get(v)!;
  const q = beads.get(next[v])!;
  const d = Math.hypot(q.x - p.x, q.y - p.y);
  const [ux, uy] = [(q.x - p.x) / d, (q.y - p.y) / d];
  const end = q.depth === 0 ? 0 : gap;
  return `M${r1(p.x + ux * gap)} ${r1(p.y + uy * gap)}L${r1(q.x - ux * end)} ${r1(q.y - uy * end)}`;
}
