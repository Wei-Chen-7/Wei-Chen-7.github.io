/**
 * Turns a laid-out graph into SVG path strings and tones. Shared by the
 * explorer, the still pictures and the share image.
 */
import type { Drawing, Graph, Point } from "./powermap";

const r2 = (v: number) => Math.round(v * 100) / 100;

/** 0 for a number one step from a loop, 1 for the farthest ones. The stylesheet turns it into a grey. */
export const farness = (depth: number, deepest: number) =>
  deepest > 1 && depth > 0 ? r2((depth - 1) / (deepest - 1)) : 0;

type Ring = Drawing["rings"][number];

/** The ring each vertex sits on, or undefined for vertices in a tree. */
export function ringLookup(drawing: Drawing): (Ring | undefined)[] {
  const at: (Ring | undefined)[] = new Array(drawing.points.length).fill(undefined);
  for (const ring of drawing.rings) for (const v of ring.loop) at[v] = ring;
  return at;
}

/** Angle from v to the next vertex on its ring, always clockwise. */
function sweep(ring: Ring, p: Point, q: Point): { from: number; by: number } {
  const from = Math.atan2(p[1] - ring.y, p[0] - ring.x);
  const to = Math.atan2(q[1] - ring.y, q[0] - ring.x);
  const by = (((to - from) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
  return { from, by };
}

/* A fixed point's arrow back to itself: most of a circle, sitting on top. */
const SELF = 0.74;
const selfPoint = (p: Point, d: number, degrees: number): Point => {
  const a = (degrees * Math.PI) / 180;
  return [p[0] + d * SELF * Math.cos(a), p[1] - d * 1.32 + d * SELF * Math.sin(a)];
};

/**
 * The arrow from v to the number it maps to. Straight ones stop `gap` short of
 * the digits at either end; a loop's own numbers sit on discs, which cover the ends.
 */
export function arrow(
  graph: Pick<Graph, "next" | "depth">,
  drawing: Drawing,
  ring: Ring | undefined,
  v: number,
  gap = 0
): string {
  const p = drawing.points[v];
  const w = graph.next[v];
  const q = drawing.points[w];
  const d = drawing.node;
  if (v === w) {
    const [a, b] = selfPoint(p, d, 140);
    const [e, f] = selfPoint(p, d, 40);
    return `M${r2(a)} ${r2(b)}A${r2(d * SELF)} ${r2(d * SELF)} 0 1 1 ${r2(e)} ${r2(f)}`;
  }
  if (!ring) {
    const length = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
    const [ux, uy] = [(q[0] - p[0]) / length, (q[1] - p[1]) / length];
    const end = graph.depth[w] === 0 ? 0 : gap;
    return `M${r2(p[0] + ux * gap)} ${r2(p[1] + uy * gap)}L${r2(q[0] - ux * end)} ${r2(q[1] - uy * end)}`;
  }
  const { by } = sweep(ring, p, q);
  return `M${p[0]} ${p[1]}A${ring.r} ${ring.r} 0 ${by > Math.PI + 1e-6 ? 1 : 0} 1 ${q[0]} ${q[1]}`;
}

/** Every arrow of the graph, as one path for the trees and one for the loops. */
export function arrows(graph: Pick<Graph, "next" | "depth">, drawing: Drawing, gap = 0) {
  const at = ringLookup(drawing);
  let trees = "";
  let loops = "";
  graph.next.forEach((_, v) => {
    if (graph.depth[v] === 0) loops += arrow(graph, drawing, at[v], v);
    else trees += arrow(graph, drawing, undefined, v, gap);
  });
  return { trees, loops };
}

/** Arrowheads on the loops: halfway along each arrow, where there is room. */
export function loopHeads(graph: Pick<Graph, "next">, drawing: Drawing): string {
  let out = "";
  const head = (x: number, y: number, t: number, s: number) => {
    const at = (f: number, g: number) =>
      `${r2(x + f * Math.cos(t) - g * Math.sin(t))} ${r2(y + f * Math.sin(t) + g * Math.cos(t))}`;
    out += `M${at(s, 0)}L${at(-s * 0.7, s * 0.8)}L${at(-s * 0.7, -s * 0.8)}Z`;
  };
  for (const ring of drawing.rings) {
    if (ring.loop.length === 1) {
      const p = drawing.points[ring.loop[0]];
      head(...selfPoint(p, drawing.node, 14), (118 * Math.PI) / 180, drawing.node * 0.36);
      continue;
    }
    const s = Math.min(6, drawing.node * 0.46);
    for (const v of ring.loop) {
      const { from, by } = sweep(ring, drawing.points[v], drawing.points[graph.next[v]]);
      if (ring.r * by - 2 * drawing.node < s * 1.7) continue;
      const a = from + by / 2;
      head(ring.x + ring.r * Math.cos(a), ring.y + ring.r * Math.sin(a), a + Math.PI / 2, s);
    }
  }
  return out;
}

/** Where a marker is after a fraction t of the arrow out of v. */
export function pointAlong(
  graph: Pick<Graph, "next">,
  drawing: Drawing,
  ring: Ring | undefined,
  v: number,
  t: number
): Point {
  const p = drawing.points[v];
  const q = drawing.points[graph.next[v]];
  if (!ring || ring.loop.length < 2) return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
  const { from, by } = sweep(ring, p, q);
  return [ring.x + ring.r * Math.cos(from + by * t), ring.y + ring.r * Math.sin(from + by * t)];
}
