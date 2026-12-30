/**
 * The functional digraph of x ↦ k·xⁿ mod m: its loops, its trees, and a
 * drawing of the whole thing. Pure functions with no React in them, shared by
 * the home page, the essay and the share image. `npm run check:math` tests them.
 */

export type MapParams = { k: number; n: number; m: number };
export type Point = [number, number];

export type Graph = MapParams & {
  /** Where each number goes. */
  next: number[];
  /** Steps from each number to its loop; 0 means it is on one. */
  depth: number[];
  /** The loops, each in the order the map visits it. */
  loops: number[][];
  /** Numbers that map to v, not counting the one before it on its loop. */
  children: number[][];
};

export type Orbit = {
  /** The start and everything after it, up to the last number before a repeat. */
  path: number[];
  /** Steps taken before the loop. */
  tail: number;
  /** Length of the loop. */
  period: number;
};

export function gcd(a: number, b: number): number {
  while (b) [a, b] = [b, a % b];
  return a;
}

/** b^e mod m. Exact while m² stays under 2⁵³. */
export function powMod(b: number, e: number, m: number): number {
  let r = 1 % m;
  b %= m;
  while (e > 0) {
    if (e % 2 === 1) r = (r * b) % m;
    b = (b * b) % m;
    e = Math.floor(e / 2);
  }
  return r;
}

export const applyMap = ({ k, n, m }: MapParams, x: number) =>
  ((k % m) * powMod(x, n, m)) % m;

export function buildGraph({ k, n, m }: MapParams): Graph {
  const next = Array.from({ length: m }, (_, x) => applyMap({ k, n, m }, x));
  return { k, n, m, ...analyse(next) };
}

/** Loops, depths and children of any map from {0, …, N−1} to itself. */
export function analyse(next: number[]): Pick<Graph, "next" | "depth" | "loops" | "children"> {
  const size = next.length;
  const state = new Array<number>(size).fill(0); // 0 new, 1 on this walk, 2 done
  const depth = new Array<number>(size).fill(-1);
  const loops: number[][] = [];

  for (let start = 0; start < size; start++) {
    const walk: number[] = [];
    let v = start;
    while (state[v] === 0) {
      state[v] = 1;
      walk.push(v);
      v = next[v];
    }
    if (state[v] === 1) {
      const loop = walk.slice(walk.indexOf(v));
      loop.forEach((y) => (depth[y] = 0));
      loops.push(loop);
    }
    for (let i = walk.length - 1; i >= 0; i--) {
      if (depth[walk[i]] < 0) depth[walk[i]] = depth[next[walk[i]]] + 1;
      state[walk[i]] = 2;
    }
  }

  const children = next.map(() => [] as number[]);
  for (let x = 0; x < size; x++) if (depth[x] > 0) children[next[x]].push(x);
  return { next, depth, loops, children };
}

export function orbitOf(next: number[], start: number): Orbit {
  const seen = new Map<number, number>();
  const path: number[] = [];
  let v = start;
  while (!seen.has(v)) {
    seen.set(v, path.length);
    path.push(v);
    v = next[v];
  }
  const tail = seen.get(v)!;
  return { path, tail, period: path.length - tail };
}

/** "3 of length 2, 1 of length 5" as sorted [length, count] pairs. */
export function loopCounts(loops: number[][]): [number, number][] {
  const counts = new Map<number, number>();
  for (const l of loops) counts.set(l.length, (counts.get(l.length) ?? 0) + 1);
  return [...counts].sort((a, b) => a[0] - b[0]);
}

/** p − 1 as (the part whose primes divide n) × (the rest): trees, then loops. */
export function split(order: number, n: number): { trees: number; loops: number } {
  let loops = order;
  for (let d = gcd(loops, n); d > 1; d = gcd(loops, n)) loops /= d;
  return { trees: order / loops, loops };
}

/* ------------------------------------------------------------------ */
/* Drawing                                                              */
/* ------------------------------------------------------------------ */

const NODE = 11; // vertex radius
const GAP = 30; // least distance between neighbours in one tree layer
const STEP = 41; // distance between tree layers, unless a drawing asks for less
const TAU = Math.PI * 2;

type Piece = {
  loop: number[];
  at: Map<number, Point>;
  ring: number;
  /** Direction the self-loop of a fixed point sticks out in. */
  selfAngle: number;
  r: number; // radius of the enclosing circle
};

export type Drawing = {
  width: number;
  height: number;
  /** Vertex radius after scaling. */
  node: number;
  points: Point[];
  rings: { loop: number[]; x: number; y: number; r: number; selfAngle: number }[];
};

/** Leaves of the tree hanging at v, which decides how much angle it gets. */
function leaves(v: number, children: number[][]): number {
  const kids = children[v];
  return kids.length ? kids.reduce((s, u) => s + leaves(u, children), 0) : 1;
}

/** Loop on a ring, trees growing outwards, every vertex level on one circle. */
function radial(loop: number[], children: number[][], step: number): Piece {
  const L = loop.length;
  const weights = loop.map((v) => leaves(v, children));
  const total = weights.reduce((a, b) => a + b, 0);
  const hasTrees = loop.some((v) => children[v].length > 0);
  // A fixed point keeps a gap at the top for the arrow back to itself.
  const usable = L === 1 ? TAU * 0.84 : TAU;
  const perLeaf = usable / total;

  const thinnest: number[] = [];
  const scan = (v: number, d: number) =>
    children[v].forEach((u) => {
      const w = leaves(u, children);
      thinnest[d] = Math.min(thinnest[d] ?? Infinity, w);
      scan(u, d + 1);
    });
  loop.forEach((v) => scan(v, 1));

  const between = L > 40 ? 5 : 13; // from disc to disc; on a very long loop they all but touch
  let ring = L === 1 ? 0 : L === 2 ? 23 : 0;
  if (L > 1)
    for (let i = 0; i < L; i++) {
      const arc = Math.min(Math.PI, (perLeaf * (weights[i] + weights[(i + 1) % L])) / 2);
      ring = Math.max(ring, (NODE * 2 + between) / (2 * Math.sin(arc / 2)));
    }
  let first = ring + step;
  thinnest.forEach((w, d) => {
    first = Math.max(first, GAP / Math.min(1.9, perLeaf * w) - (d - 1) * step);
  });
  if (L > 1 && hasTrees) ring = Math.max(ring, first - step);

  const at = new Map<number, Point>();
  const layer = (d: number) => (L === 1 ? first : ring + step) + (d - 1) * step;
  const spread = (v: number, d: number, from: number, to: number) => {
    const all = children[v].reduce((s, u) => s + leaves(u, children), 0);
    let a = from;
    for (const u of children[v]) {
      const w = ((to - from) * leaves(u, children)) / all;
      at.set(u, [layer(d) * Math.cos(a + w / 2), layer(d) * Math.sin(a + w / 2)]);
      spread(u, d + 1, a, a + w);
      a += w;
    }
  };
  let a = L === 1 ? -Math.PI / 2 + TAU * 0.08 : -Math.PI / 2 - (perLeaf * weights[0]) / 2;
  loop.forEach((v, i) => {
    const w = perLeaf * weights[i];
    const mid = L === 1 ? -Math.PI / 2 : a + w / 2;
    at.set(v, [ring * Math.cos(mid), ring * Math.sin(mid)]);
    spread(v, 1, a, a + w);
    a += w;
  });
  return enclose({ loop, at, ring, selfAngle: -Math.PI / 2, r: 0 });
}

/**
 * A fixed point and its tree. Every branch points as far from its neighbours
 * as it can, and sits as close to its parent as the other branches allow.
 */
function branching(loop: number[], children: number[][], step: number): Piece {
  type Cloud = { ids: number[]; pts: Point[] };
  const shift = (c: Cloud, dir: number, d: number): Point[] => {
    const [cos, sin] = [Math.cos(dir), Math.sin(dir)];
    return c.pts.map(([x, y]) => [cos * (x + d) - sin * y, sin * (x + d) + cos * y]);
  };
  const near = (a: Point[], b: Point[], gap: number) =>
    a.some((p) => b.some((q) => (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 < gap * gap));

  const grow = (v: number, isRoot: boolean): Cloud => {
    let subs = children[v].map((u) => grow(u, false));
    const c = subs.length;
    if (!c) return { ids: [v], pts: [[0, 0]] };

    // Keep big branches away from each other by giving them spread-out slots.
    if (new Set(subs.map((s) => s.ids.length)).size > 1) {
      const slots: (Cloud | undefined)[] = new Array(c).fill(undefined);
      const taken: number[] = [];
      for (const s of [...subs].sort((x, y) => y.ids.length - x.ids.length)) {
        let best = -1;
        let room = -1;
        for (let i = 0; i < c; i++) {
          if (slots[i]) continue;
          const gaps = taken.map((t) => {
            const g = Math.abs(t - i);
            return isRoot ? Math.min(g, c - g) : g;
          });
          const score = taken.length ? Math.min(...gaps) : -Math.abs(i - (c - 1) / 2) + c;
          if (score > room) [room, best] = [score, i];
        }
        slots[best] = s;
        taken.push(best);
      }
      subs = slots as Cloud[];
    }

    // The root keeps a gap at the top for the arrow back to itself; any other
    // vertex treats the edge to its parent as one more branch.
    const dirs = subs.map((_, i) =>
      isRoot
        ? -Math.PI / 2 + TAU * 0.08 + (TAU * 0.84 * (i + 0.5)) / c
        : -Math.PI + (TAU * (i + 1)) / (c + 1)
    );

    // Place branches smallest first; branches of one size share a distance.
    const placed: Point[][] = new Array(c);
    const done: number[] = [];
    const sizes = [...new Set(subs.map((s) => s.ids.length))].sort((x, y) => x - y);
    for (const size of sizes) {
      const group = subs.flatMap((s, i) => (s.ids.length === size ? [i] : []));
      const clash = () =>
        group.some(
          (i, g) =>
            near(placed[i], [[0, 0]], step - 1) ||
            done.some((j) => near(placed[i], placed[j], GAP)) ||
            group.some((j, h) => h > g && near(placed[i], placed[j], GAP))
        );
      for (let d = step; d < 1200; d += 3) {
        for (const i of group) placed[i] = shift(subs[i], dirs[i], d);
        if (!clash()) break;
      }
      done.push(...group);
    }
    return { ids: [v, ...subs.flatMap((s) => s.ids)], pts: [[0, 0], ...placed.flat()] };
  };

  const { ids, pts } = grow(loop[0], true);
  const at = new Map<number, Point>(ids.map((v, i) => [v, pts[i]]));
  return enclose({ loop, at, ring: 0, selfAngle: -Math.PI / 2, r: 0 });
}

/** Centre a piece on its smallest enclosing circle and record the radius. */
function enclose(piece: Piece): Piece {
  const pts = [...piece.at.values()];
  if (piece.loop.length === 1) {
    const [x, y] = piece.at.get(piece.loop[0])!;
    pts.push([x, y - NODE * 2.1]); // room for the arrow back to itself
  }
  let cx = 0;
  let cy = 0;
  // Step towards the farthest point with a shrinking stride.
  for (let i = 1; i <= 240; i++) {
    let far = pts[0];
    let best = -1;
    for (const p of pts) {
      const d = (p[0] - cx) ** 2 + (p[1] - cy) ** 2;
      if (d > best) [best, far] = [d, p];
    }
    cx += (far[0] - cx) / (i + 1);
    cy += (far[1] - cy) / (i + 1);
  }
  // A ring looks wrong unless it stays exactly centred.
  if (piece.loop.length > 1) cx = cy = 0;
  let r = 0;
  for (const p of pts) r = Math.max(r, Math.hypot(p[0] - cx, p[1] - cy));
  const at = new Map<number, Point>();
  piece.at.forEach((p, v) => at.set(v, [p[0] - cx, p[1] - cy]));
  return { ...piece, at, r: r + NODE + 4 };
}

type Disc = { x: number; y: number; r: number };

/** Try to fit circles into a W × H box, largest first, each into a corner. */
function fitDiscs(radii: number[], W: number, H: number): Disc[] | null {
  const placed: Disc[] = [];
  for (const r of radii) {
    if (2 * r > W + 1e-6 || 2 * r > H + 1e-6) return null;
    const spots: Point[] = [
      [r, r],
      [W - r, H - r],
      [W - r, r],
      [r, H - r],
    ];
    for (let i = 0; i < placed.length; i++) {
      const a = placed[i];
      const R = a.r + r;
      for (const x of [r, W - r]) {
        const q = R * R - (x - a.x) ** 2;
        if (q >= 0) spots.push([x, a.y + Math.sqrt(q)], [x, a.y - Math.sqrt(q)]);
      }
      for (const y of [r, H - r]) {
        const q = R * R - (y - a.y) ** 2;
        if (q >= 0) spots.push([a.x + Math.sqrt(q), y], [a.x - Math.sqrt(q), y]);
      }
      for (let j = 0; j < i; j++) {
        const b = placed[j];
        const S = b.r + r;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        if (d > R + S || d === 0) continue;
        const t = (d * d + R * R - S * S) / (2 * d);
        const h = Math.sqrt(Math.max(0, R * R - t * t));
        const mx = a.x + (dx * t) / d;
        const my = a.y + (dy * t) / d;
        spots.push([mx - (dy * h) / d, my + (dx * h) / d], [mx + (dy * h) / d, my - (dx * h) / d]);
      }
    }
    let best: Disc | null = null;
    let bestScore = -Infinity;
    for (const [x, y] of spots) {
      if (x < r - 1e-6 || y < r - 1e-6 || x > W - r + 1e-6 || y > H - r + 1e-6) continue;
      if (placed.some((p) => Math.hypot(p.x - x, p.y - y) < p.r + r - 1e-6)) continue;
      const score = Math.hypot((x - W / 2) / W, (y - H / 2) / H);
      if (score > bestScore + 1e-9) [bestScore, best] = [score, { x, y, r }];
    }
    if (!best) return null;
    placed.push(best);
  }
  return placed;
}

/** Rows of circles, for graphs with very many small loops. */
function shelve(radii: number[], aspect: number): { discs: Disc[]; W: number; H: number } {
  const area = radii.reduce((s, r) => s + 4 * r * r, 0);
  let best: { discs: Disc[]; W: number; H: number } | null = null;
  for (let i = 0; i < 40; i++) {
    const limit = Math.max(2 * radii[0], Math.sqrt(area * aspect) * (0.8 + i * 0.03));
    const rows: number[][] = [[]];
    let used = 0;
    radii.forEach((r, j) => {
      if (used + 2 * r > limit + 1e-6 && rows[rows.length - 1].length) {
        rows.push([]);
        used = 0;
      }
      rows[rows.length - 1].push(j);
      used += 2 * r;
    });
    const widths = rows.map((row) => row.reduce((s, j) => s + 2 * radii[j], 0));
    const W = Math.max(...widths);
    const discs: Disc[] = [];
    let y = 0;
    rows.forEach((row, q) => {
      const h = Math.max(...row.map((j) => radii[j]));
      let x = (W - widths[q]) / 2;
      for (const j of row) {
        discs[j] = { x: x + radii[j], y: y + h, r: radii[j] };
        x += 2 * radii[j];
      }
      y += 2 * h;
    });
    if (!best || Math.max(W / aspect, y) < Math.max(best.W / aspect, best.H)) best = { discs, W, H: y };
  }
  return best!;
}

/**
 * Lay the graph out in a width × height box. Coordinates are rounded so the
 * server and the browser agree on them to the last digit.
 */
export function drawGraph(
  graph: Pick<Graph, "next" | "loops" | "children">,
  width: number,
  height: number,
  { maxScale = 2.3, inRows = false, step = STEP }: { maxScale?: number; inRows?: boolean; /** Distance between the layers of a tree. */ step?: number } = {}
): Drawing {
  const pieces = graph.loops
    .map((loop) => {
      const flat = radial(loop, graph.children, step);
      if (loop.length > 1) return flat;
      const tree = branching(loop, graph.children, step);
      return tree.r <= flat.r * 1.1 ? tree : flat;
    })
    .sort((a, b) => b.r - a.r || a.loop[0] - b.loop[0]);
  const radii = pieces.map((p) => p.r);
  const aspect = width / height;

  // Tidy rows where they cost little; otherwise circles tucked into corners.
  let { discs, W, H } = shelve(radii, aspect);
  const rows = Math.max(W / aspect, H);
  if (!inRows && pieces.length <= 36) {
    let lo = 2 * radii[0] * Math.min(1, 1 / aspect);
    let hi = rows;
    let best = fitDiscs(radii, hi * aspect, hi);
    for (let i = 0; i < 14; i++) {
      const mid = (lo + hi) / 2;
      const attempt = fitDiscs(radii, mid * aspect, mid);
      if (attempt) [hi, best] = [mid, attempt];
      else lo = mid;
    }
    if (best && hi < rows * 0.93) discs = best;
  }

  // Trim to what is actually used, then centre it.
  const x0 = Math.min(...discs.map((d) => d.x - d.r));
  const x1 = Math.max(...discs.map((d) => d.x + d.r));
  const y0 = Math.min(...discs.map((d) => d.y - d.r));
  const y1 = Math.max(...discs.map((d) => d.y + d.r));
  W = x1 - x0;
  H = y1 - y0;
  const scale = Math.min(maxScale, width / W, height / H);
  const ox = (width - W * scale) / 2 - x0 * scale;
  const oy = (height - H * scale) / 2 - y0 * scale;
  const round = (v: number) => Math.round(v * 100) / 100;

  const points: Point[] = new Array(graph.next.length);
  const rings: Drawing["rings"] = [];
  pieces.forEach((piece, i) => {
    const cx = ox + discs[i].x * scale;
    const cy = oy + discs[i].y * scale;
    piece.at.forEach((p, v) => (points[v] = [round(cx + p[0] * scale), round(cy + p[1] * scale)]));
    rings.push({
      loop: piece.loop,
      x: round(cx),
      y: round(cy),
      r: round(piece.ring * scale),
      selfAngle: piece.selfAngle,
    });
  });
  return { width, height, node: round(NODE * scale), points, rings };
}
