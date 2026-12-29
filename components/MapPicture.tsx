import { useMemo } from "react";
import { buildGraph, drawGraph, gcd, loopCounts, orbitOf, type MapParams } from "@/lib/powermap";
import { arrow, arrows, farness, loopHeads, ringLookup } from "@/lib/mapart";

/** "one loop of 10 and two fixed points", for captions and screen readers. */
export function describeLoops(loops: number[][]): string {
  const words = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];
  const count = (c: number) => words[c] ?? String(c);
  const parts = loopCounts(loops)
    .reverse()
    .map(([length, c]) =>
      length === 1
        ? `${count(c)} fixed point${c > 1 ? "s" : ""}`
        : `${count(c)} loop${c > 1 ? "s" : ""} of ${length}`
    );
  return parts.length > 1 ? `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}` : parts[0];
}

export const capital = (s: string) => s[0].toUpperCase() + s.slice(1);

/** "2x² mod 27", in words a screen reader can say. */
export function sayMap({ k, n, m }: MapParams): string {
  const power = n === 1 ? "x" : n === 2 ? "x squared" : n === 3 ? "x cubed" : `x to the ${n}`;
  return `${k === 1 ? "" : `${k} `}${power} mod ${m}`;
}

type Props = MapParams & {
  width?: number;
  height?: number;
  /** How many pixels one unit of the drawing takes on the screen. The digits grow where that is little. */
  unit?: number;
  maxScale?: number;
  /** Distance between the layers of a tree. */
  step?: number;
  /** Line the components up in rows instead of packing them. */
  inRows?: boolean;
  /** Light up the path from this number. */
  start?: number;
  /** Told the number that the visitor points at, or goes to with the arrow keys. */
  onPoint?: (x: number) => void;
  /** Draw only the numbers that share no factor with m. */
  unitsOnly?: boolean;
  /** Print something else on a number, such as its logarithm. */
  rename?: Record<number, number>;
  className?: string;
};

const REACH = 26; // how near to a number counts as pointing at it, in the units of the layout before scaling
const DISC = 11; // the radius of a disc in those units

/** The digraph of x ↦ k·xⁿ mod m, with every number in its place. */
export default function MapPicture({
  k,
  n,
  m,
  width = 720,
  height = 700,
  unit = 1,
  maxScale,
  step,
  inRows,
  start,
  onPoint,
  unitsOnly = false,
  rename,
  className = "",
}: Props) {
  const { shown, list, drawing, deepest, at } = useMemo(() => {
    const graph = buildGraph({ k, n, m });
    const shown = unitsOnly ? keepUnits(graph, m) : graph;
    const drawing = drawGraph(shown, width, height, { maxScale, inRows, step });
    return { shown, list: unitsOnly ? units(m) : null, drawing, deepest: Math.max(...shown.depth), at: ringLookup(drawing) };
  }, [k, n, m, unitsOnly, width, height, maxScale, inRows, step]);
  const size = labelSize(drawing.node, unit);
  const gap = lineGap(drawing.node, size);
  const { trees, loops } = arrows(shown, drawing, gap);
  const from = start === undefined ? -1 : list ? list.indexOf(start) : start;
  const orbit = from < 0 ? null : orbitOf(shown.next, from);

  const point = (e: React.PointerEvent<SVGSVGElement> | React.MouseEvent<SVGSVGElement>) => {
    const toDrawing = e.currentTarget.getScreenCTM()?.inverse();
    if (!toDrawing) return;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(toDrawing);
    let near = (REACH * drawing.node) / DISC;
    let best = -1;
    drawing.points.forEach(([x, y], v) => {
      const d = Math.hypot(x - p.x, y - p.y);
      if (d < near) [near, best] = [d, v];
    });
    if (best >= 0) onPoint!(numberAt(best));
  };

  const numberAt = (v: number) => (list ? list[v] : v);
  const labelOf = (v: number) => (rename ? rename[numberAt(v)] : numberAt(v));
  const last = shown.next.length - 1;
  const walk = (e: React.KeyboardEvent) => {
    const to = { ArrowRight: from + 1, ArrowUp: from + 1, ArrowLeft: from - 1, ArrowDown: from - 1, Home: 0, End: last }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    onPoint!(numberAt(Math.min(last, Math.max(0, to))));
  };
  const what = `${unitsOnly ? "The invertible part of the" : "The"} map ${sayMap({ k, n, m })}: ${describeLoops(shown.loops)}.`;

  return (
    <svg
      className={`map${onPoint ? " is-live" : ""} ${className}`.trim()}
      viewBox={`0 0 ${width} ${height}`}
      {...(onPoint
        ? {
            role: "slider",
            tabIndex: 0,
            "aria-label": `${what} Number to follow`,
            "aria-valuemin": numberAt(0),
            "aria-valuemax": numberAt(last),
            "aria-valuenow": numberAt(Math.max(0, from)),
            "aria-valuetext": orbit
              ? `${orbit.path.slice(0, 12).map(labelOf).join(", then ")}${orbit.path.length > 12 ? " and so on" : `, then ${labelOf(orbit.path[orbit.tail])} again`}`
              : "none yet",
            onKeyDown: walk,
            onPointerMove: (e: React.PointerEvent<SVGSVGElement>) => e.pointerType === "mouse" && point(e),
            onClick: point,
          }
        : { role: "img", "aria-label": what })}
    >
      <path className="map-trees" d={trees} />
      <path className="map-loops" d={loops} />
      {orbit && (
        <path className="map-path" d={orbit.path.map((v) => arrow(shown, drawing, at[v], v, gap)).join("")} />
      )}
      <path className="map-heads" d={loopHeads(shown, drawing)} />
      {drawing.points.map(([x, y], v) => (
        <Vertex
          key={v}
          at={`translate(${x} ${y})`}
          r={drawing.node}
          size={size}
          onLoop={shown.depth[v] === 0}
          onPath={orbit?.path.includes(v)}
          far={farness(shown.depth[v], deepest)}
        >
          {labelOf(v)}
        </Vertex>
      ))}
      {orbit && (
        <circle className="map-from" cx={drawing.points[from][0]} cy={drawing.points[from][1]} r={drawing.node + 4 / unit} />
      )}
    </svg>
  );
}

/** One number: digits on a disc if it is on a loop, plain digits in a tree. */
export function Vertex({
  at,
  style,
  r,
  size,
  onLoop,
  onPath = false,
  far,
  children,
}: {
  /** Where it is: an attribute in still pictures, a style where it has to glide. */
  at?: string;
  style?: React.CSSProperties;
  r: number;
  size: number;
  onLoop: boolean;
  onPath?: boolean;
  far: number;
  children: number;
}) {
  return (
    <g
      className={`vertex${onLoop ? " on-loop" : ""}${onPath ? " on-path" : ""}`}
      transform={at}
      style={{ ...style, "--far": far } as React.CSSProperties}
    >
      <circle r={r} />
      <text fontSize={children > 99 ? r2(size * 0.82) : size}>{children}</text>
    </g>
  );
}

const r2 = (v: number) => Math.round(v * 100) / 100;

/** The digits sit quietly on their disc where there is room, and fill it where the picture comes out small. */
export const labelSize = (node: number, unit = 1) => r2(Math.min(node * 1.3, Math.max(node * 1.02, 11 / unit)));

/** How far from the middle of a number its lines end. */
export const lineGap = (node: number, size: number) => Math.max(node * 1.02, size * 0.82);

/** The numbers below m that share no factor with it. */
export function units(m: number): number[] {
  return Array.from({ length: m }, (_, x) => x).filter((x) => gcd(x, m) === 1);
}

/** The same graph on the numbers coprime to m, renumbered 0, 1, 2, … */
export function keepUnits(graph: ReturnType<typeof buildGraph>, m: number): ReturnType<typeof buildGraph> {
  const list = units(m);
  const index = new Map(list.map((x, i) => [x, i]));
  return {
    ...graph,
    next: list.map((x) => index.get(graph.next[x])!),
    depth: list.map((x) => graph.depth[x]),
    loops: graph.loops.filter((l) => index.has(l[0])).map((l) => l.map((x) => index.get(x)!)),
    children: list.map((x) => graph.children[x].map((y) => index.get(y)!)),
  };
}
