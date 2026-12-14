/* The functional digraph of x ↦ k·xⁿ mod m, drawn in full at build time.
 *
 * Each component is a cycle with trees hanging off it. Cycle vertices sit
 * evenly on a ring (red, arrows running clockwise); tree vertices fan out
 * radially from the vertex they map to. A fixed point sits at the centre of
 * its component with a self-loop on top. Components are packed left to right,
 * largest first. Colours come from the theme tokens, so the figure follows
 * light and dark mode. */

type Pt = { x: number; y: number };

const NODE_R = 8.5; // vertex radius
const STEP = 34; // radial distance between tree levels
const ARC = 36; // spacing between cycle vertices along the ring
const MIN_RING = 22; // smallest ring radius (2-cycles)
const LOOP_GAP = (70 * Math.PI) / 180; // wedge kept free for a self-loop
const BALLOON = (200 * Math.PI) / 180; // fan width around a deeper parent
const GAP = 30; // horizontal space between components
const PAD = 6; // outer padding of the drawing

function powmod(b: number, e: number, m: number): number {
  let r = 1 % m;
  let base = b % m;
  let ex = e;
  while (ex > 0) {
    if (ex & 1) r = (r * base) % m;
    base = (base * base) % m;
    ex >>= 1;
  }
  return r;
}

function polar(r: number, a: number): Pt {
  return { x: r * Math.cos(a), y: r * Math.sin(a) };
}

function f2(v: number): string {
  return Number(v.toFixed(2)).toString();
}

type Layout = {
  pos: Map<number, Pt>;
  cycle: number[];
  ring: number; // ring radius (0 for a fixed point)
  angle: Map<number, number>; // angle of each cycle vertex
  box: { x0: number; y0: number; x1: number; y1: number };
};

function analyse(k: number, n: number, m: number) {
  const F = Array.from({ length: m }, (_, x) => (k * powmod(x, n, m)) % m);

  const onCycle = new Array<boolean>(m).fill(false);
  for (let x = 0; x < m; x++) {
    let s = x;
    for (let i = 0; i < m; i++) s = F[s];
    let c = s;
    do {
      onCycle[c] = true;
      c = F[c];
    } while (c !== s);
  }

  const kids: number[][] = Array.from({ length: m }, () => []);
  for (let x = 0; x < m; x++) if (!onCycle[x]) kids[F[x]].push(x);

  const weight = new Map<number, number>();
  const w = (v: number): number => {
    const cached = weight.get(v);
    if (cached !== undefined) return cached;
    const total = kids[v].length ? kids[v].reduce((s, c) => s + w(c), 0) : 1;
    weight.set(v, total);
    return total;
  };
  const size = (v: number): number => 1 + kids[v].reduce((s, c) => s + size(c), 0);

  const cycles: number[][] = [];
  const seen = new Set<number>();
  for (let x = 0; x < m; x++) {
    if (!onCycle[x] || seen.has(x)) continue;
    const cyc: number[] = [];
    let c = x;
    do {
      cyc.push(c);
      seen.add(c);
      c = F[c];
    } while (c !== x);
    cycles.push(cyc);
  }
  const compSize = (cyc: number[]) => cyc.reduce((s, c) => s + size(c), 0);
  cycles.sort((a, b) => compSize(b) - compSize(a) || a[0] - b[0]);

  return { F, kids, w, cycles };
}

function layoutComponent(
  cycle: number[],
  kids: number[][],
  w: (v: number) => number
): Layout {
  const pos = new Map<number, Pt>();
  const angle = new Map<number, number>();
  const L = cycle.length;
  const ring = L === 1 ? 0 : Math.max(MIN_RING, (L * ARC) / (2 * Math.PI));

  // Spread a vertex's preimages over the angular range [a0, a1]. Vertices
  // that hang off the cycle go out radially from the centre; anything deeper
  // fans around its own parent, facing away from the centre, so a vertex
  // with many preimages reads as a hub.
  const fan = (v: number, depth: number, a0: number, a1: number) => {
    const total = kids[v].reduce((s, c) => s + w(c), 0);
    const p = pos.get(v)!;
    let lo = a0;
    let hi = a1;
    if (depth > 1) {
      const dir = Math.atan2(p.y, p.x);
      const span = Math.max(a1 - a0, BALLOON);
      lo = dir - span / 2;
      hi = dir + span / 2;
    }
    let a = lo;
    for (const c of kids[v]) {
      const span = ((hi - lo) * w(c)) / total;
      const mid = a + span / 2;
      if (depth === 1) {
        pos.set(c, polar(ring + STEP, mid));
      } else {
        const d = polar(STEP * 1.2, mid);
        pos.set(c, { x: p.x + d.x, y: p.y + d.y });
      }
      fan(c, depth + 1, a, a + span);
      a += span;
    }
  };

  if (L === 1) {
    const v = cycle[0];
    pos.set(v, { x: 0, y: 0 });
    angle.set(v, -Math.PI / 2);
    // Keep the top wedge free for the self-loop.
    fan(v, 1, -Math.PI / 2 + LOOP_GAP / 2, (3 * Math.PI) / 2 - LOOP_GAP / 2);
  } else {
    const sector = (2 * Math.PI) / L;
    cycle.forEach((v, i) => {
      const a = -Math.PI / 2 + i * sector;
      angle.set(v, a);
      pos.set(v, polar(ring, a));
      fan(v, 1, a - sector / 2, a + sector / 2);
    });
  }

  let x0 = Infinity,
    y0 = Infinity,
    x1 = -Infinity,
    y1 = -Infinity;
  for (const p of pos.values()) {
    x0 = Math.min(x0, p.x - NODE_R);
    y0 = Math.min(y0, p.y - NODE_R);
    x1 = Math.max(x1, p.x + NODE_R);
    y1 = Math.max(y1, p.y + NODE_R);
  }
  if (L === 1) y0 = Math.min(y0, -NODE_R - 30); // room for the loop
  if (L === 2) {
    x0 = Math.min(x0, -ring - 2);
    x1 = Math.max(x1, ring + 2);
  }
  return { pos, cycle, ring, angle, box: { x0, y0, x1, y1 } };
}

export default function Digraph({
  k,
  n,
  m,
  caption,
}: {
  k: number;
  n: number;
  m: number;
  caption: string;
}) {
  const { F, kids, w, cycles } = analyse(k, n, m);
  const layouts = cycles.map((c) => layoutComponent(c, kids, w));

  // Pack components left to right on a shared centre line.
  const top = Math.min(...layouts.map((l) => l.box.y0));
  const bottom = Math.max(...layouts.map((l) => l.box.y1));
  let cursor = PAD;
  const offsets = layouts.map((l) => {
    const dx = cursor - l.box.x0;
    cursor += l.box.x1 - l.box.x0 + GAP;
    return { dx, dy: PAD - top };
  });
  const width = cursor - GAP + PAD;
  const height = bottom - top + 2 * PAD;

  const id = `dg-${k}-${n}-${m}`;
  const lengths = cycles.map((c) => c.length).join(", ");
  const label = `Functional digraph of x maps to ${k} x to the ${n} mod ${m}: ${m} vertices in ${cycles.length} components, with cycles of length ${lengths}.`;

  const edges: React.ReactNode[] = [];
  const nodes: React.ReactNode[] = [];

  layouts.forEach((l, ci) => {
    const { dx, dy } = offsets[ci];
    const at = (v: number): Pt => {
      const p = l.pos.get(v)!;
      return { x: p.x + dx, y: p.y + dy };
    };

    // Tree edges: child → parent, trimmed to the vertex circles.
    for (const [v] of l.pos) {
      if (l.angle.has(v)) continue;
      const a = at(v);
      const b = at(F[v]);
      const len = Math.hypot(b.x - a.x, b.y - a.y);
      const ux = (b.x - a.x) / len;
      const uy = (b.y - a.y) / len;
      edges.push(
        <line
          key={`t${v}`}
          className="dg-edge"
          x1={f2(a.x + ux * NODE_R)}
          y1={f2(a.y + uy * NODE_R)}
          x2={f2(b.x - ux * (NODE_R + 1.5))}
          y2={f2(b.y - uy * (NODE_R + 1.5))}
          markerEnd={`url(#${id}-ink)`}
        />
      );
    }

    // Cycle edges: clockwise arcs along the ring, or a self-loop.
    if (l.cycle.length === 1) {
      const c = at(l.cycle[0]);
      const s = polar(NODE_R, (-115 * Math.PI) / 180);
      const e = polar(NODE_R + 1.5, (-65 * Math.PI) / 180);
      edges.push(
        <path
          key={`loop${l.cycle[0]}`}
          className="dg-cycle"
          d={`M${f2(c.x + s.x)},${f2(c.y + s.y)} C${f2(c.x - 22)},${f2(c.y - 36)} ${f2(c.x + 22)},${f2(c.y - 36)} ${f2(c.x + e.x)},${f2(c.y + e.y)}`}
          markerEnd={`url(#${id}-red)`}
        />
      );
    } else {
      const cx = dx;
      const cy = dy;
      const r = l.ring;
      l.cycle.forEach((v, i) => {
        const next = l.cycle[(i + 1) % l.cycle.length];
        const a0 = l.angle.get(v)! + NODE_R / r;
        let a1 = l.angle.get(next)! - (NODE_R + 1.5) / r;
        while (a1 <= a0) a1 += 2 * Math.PI;
        const large = a1 - a0 > Math.PI ? 1 : 0;
        const p0 = polar(r, a0);
        const p1 = polar(r, a1);
        edges.push(
          <path
            key={`c${v}`}
            className="dg-cycle"
            d={`M${f2(cx + p0.x)},${f2(cy + p0.y)} A${f2(r)},${f2(r)} 0 ${large} 1 ${f2(cx + p1.x)},${f2(cy + p1.y)}`}
            markerEnd={`url(#${id}-red)`}
          />
        );
      });
    }

    for (const [v] of l.pos) {
      const p = at(v);
      const cyc = l.angle.has(v);
      nodes.push(
        <g key={`n${v}`} className={cyc ? "dg-node is-cycle" : "dg-node"}>
          <circle cx={f2(p.x)} cy={f2(p.y)} r={NODE_R} />
          <text x={f2(p.x)} y={f2(p.y)} dy="0.35em">
            {v}
          </text>
        </g>
      );
    }
  });

  return (
    <figure className="digraph">
      <svg
        viewBox={`0 0 ${f2(width)} ${f2(height)}`}
        role="img"
        aria-labelledby={`${id}-title`}
      >
        <title id={`${id}-title`}>{label}</title>
        <defs>
          {(["ink", "red"] as const).map((tone) => (
            <marker
              key={tone}
              id={`${id}-${tone}`}
              viewBox="0 0 8 8"
              refX="8"
              refY="4"
              markerWidth="6"
              markerHeight="6"
              markerUnits="userSpaceOnUse"
              orient="auto"
            >
              <path d="M0,0 L8,4 L0,8 z" className={`dg-head is-${tone}`} />
            </marker>
          ))}
        </defs>
        <g>{edges}</g>
        <g>{nodes}</g>
      </svg>
      <figcaption>{caption}</figcaption>
    </figure>
  );
}
