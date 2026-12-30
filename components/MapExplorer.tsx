"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import Dial from "./Dial";
import { MapsTo } from "./Glyphs";
import { Vertex, describeLoops, labelSize, lineGap, sayMap } from "./MapPicture";
import Steps from "./Steps";
import { useSize } from "./useWidth";
import { buildGraph, drawGraph, gcd, orbitOf, powMod, type MapParams } from "@/lib/powermap";
import { arrow, arrows, farness, loopHeads, pointAlong, ringLookup } from "@/lib/mapart";
import { routes } from "@/lib/content";
import { calm } from "@/lib/motion";
import { watch } from "@/lib/sight";

type State = MapParams & { x: number };

const MAX_M = 120;
const MAX_N = 9;

/** Each preset shows something different. */
const PRESETS: { state: State; note: string }[] = [
  { state: { k: 1, n: 2, m: 89, x: 3 }, note: "Squares" },
  { state: { k: 5, n: 3, m: 73, x: 2 }, note: "Twin loops" },
  { state: { k: 1, n: 2, m: 113, x: 3 }, note: "Deep trees" },
  { state: { k: 7, n: 1, m: 15, x: 1 }, note: "Shor’s algorithm" },
];

export default function MapExplorer({
  initial = PRESETS[0].state,
  essayLink = true,
}: {
  initial?: State;
  /** Off on the essay itself. */
  essayLink?: boolean;
}) {
  const [{ k, n, m, x }, setState] = useState<State>(initial);
  const [touched, setTouched] = useState(false);
  const [figureRef, space] = useSize<HTMLDivElement>(1120, 668);
  const narrow = space.width < 640;
  const [WIDTH, HEIGHT] = narrow ? [400, 440] : space.width < 960 ? [780, 640] : [1040, 620];
  const unit = Math.min(space.width / WIDTH, space.height / HEIGHT); // pixels for one unit of the drawing

  const graph = useMemo(() => buildGraph({ k, n, m }), [k, n, m]);
  const drawing = useMemo(() => drawGraph(graph, WIDTH, HEIGHT, { step: narrow ? 32 : undefined }), [graph, WIDTH, HEIGHT, narrow]);
  const orbit = useMemo(() => orbitOf(graph.next, x), [graph, x]);
  const rings = useMemo(() => ringLookup(drawing), [drawing]);
  const deepest = useMemo(() => Math.max(...graph.depth), [graph]);
  const size = labelSize(drawing.node, unit);
  // Digits too small to read are left out, except on the path, where they are drawn larger.
  const crowded = size * unit * (m > 100 ? 0.82 : 1) < 7;
  const gap = crowded ? drawing.node * 0.45 : lineGap(drawing.node, size);
  const onWay = crowded ? { r: Math.max(drawing.node, 7.4 / unit), size: Math.max(size, 9.6 / unit) } : { r: drawing.node, size };
  const art = useMemo(
    () => ({ ...arrows(graph, drawing, gap), heads: loopHeads(graph, drawing) }),
    [graph, drawing, gap]
  );
  const onPath = useMemo(() => new Set(orbit.path), [orbit]);
  const loopRing = rings[orbit.path[orbit.tail]]!;
  // A loop that leaves no room even for those is a string of beads, and its numbers are in the line below.
  const packed = crowded && orbit.period > 1 && 2 * Math.PI * loopRing.r < orbit.period * onWay.r * 2.1;

  // The numbers glide only after a change of rule. Left on, the transition would also run when the page is zoomed.
  const [moving, setMoving] = useState(false);
  useEffect(() => {
    if (!moving) return;
    const timer = setTimeout(() => setMoving(false), 1000);
    return () => clearTimeout(timer);
  }, [moving, k, n, m, x]);

  const change = (next: Partial<State>) => {
    setTouched(true);
    setMoving(true);
    setState((old) => {
      const s = { ...old, ...next };
      s.k = Math.min(s.k, Math.max(1, s.m - 1));
      s.x = Math.min(s.x, s.m - 1);
      return s;
    });
  };

  /* After every choice a ring walks along the path, once round the loop, and rests where the two meet. */
  const runnerRef = useRef<SVGGElement>(null);
  const stepsRef = useRef<HTMLOListElement>(null);
  useEffect(() => {
    const runner = runnerRef.current;
    const figure = figureRef.current;
    if (!runner || !figure) return;

    const place = ([a, b]: [number, number]) => runner.setAttribute("transform", `translate(${a} ${b})`);
    const mark = (i: number) => {
      const items = stepsRef.current?.children;
      if (!items) return;
      for (let j = 0; j < items.length; j++) items[j].classList.toggle("now", j === i);
    };
    place(drawing.points[x]);
    mark(0);

    if (calm() || orbit.path.length === 1) return;

    const last = orbit.path.length;
    const HOP = Math.max(260, Math.min(680, 9000 / last)); // a long path is walked faster
    const at = (hop: number) => (hop < last ? hop : orbit.tail);
    let hop = 0;
    let since = performance.now() + 700; // let the numbers settle first
    let frame = 0;
    const tick = (now: number) => {
      if (now - since > HOP * 3) since = now; // the tab was asleep
      while (now - since >= HOP) {
        since += HOP;
        hop++;
        mark(at(hop));
        if (hop === last) return place(drawing.points[orbit.path[orbit.tail]]);
      }
      const t = Math.min(1, Math.max(0, (now - since) / HOP) / 0.62);
      const eased = t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2;
      const v = orbit.path[at(hop)];
      place(pointAlong(graph, drawing, rings[v], v, eased));
      frame = requestAnimationFrame(tick);
    };
    const stop = watch(figure, (seen) => {
      cancelAnimationFrame(frame);
      if (seen && hop < last) frame = requestAnimationFrame(tick);
    });
    return () => {
      stop();
      cancelAnimationFrame(frame);
    };
  }, [graph, drawing, rings, orbit, x, figureRef]);

  const pick = (e: React.MouseEvent<SVGSVGElement>) => {
    const toDrawing = e.currentTarget.getScreenCTM()?.inverse();
    if (!toDrawing) return;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(toDrawing);
    let best = 0;
    let least = Infinity;
    drawing.points.forEach(([a, b], v) => {
      const d = (a - p.x) ** 2 + (b - p.y) ** 2;
      if (d < least) [least, best] = [d, v];
    });
    change({ x: best });
  };

  const way = orbit.path.slice(0, orbit.tail).map((v) => arrow(graph, drawing, rings[v], v, gap)).join("");
  const round = orbit.path.slice(orbit.tail).map((v) => arrow(graph, drawing, rings[v], v)).join("");

  return (
    <div className="explorer">
      <div className="explorer-figure" ref={figureRef}>
        <svg
          className={`map is-live${moving ? " is-moving" : ""}${crowded ? " is-crowded" : ""}${packed ? " is-packed" : ""}`}
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          onClick={pick}
          role="img"
          aria-label={`Every number from 0 to ${m - 1} with an arrow to ${sayMap({ k, n, m })}. The arrows form ${describeLoops(graph.loops)}; every other number leads into one of them.`}
        >
          <defs>
            <filter id="ember" filterUnits="userSpaceOnUse" x="0" y="0" width={WIDTH} height={HEIGHT}>
              <feGaussianBlur stdDeviation={narrow ? 5 : 8} />
            </filter>
          </defs>
          <g key={`${k}-${n}-${m}`} className={touched ? "map-edges redrawn" : "map-edges"}>
            <path className="map-trees" d={art.trees} />
            <path className="map-loops" d={art.loops} />
            <g key={x} className="map-lit">
              <path className="map-glow" filter="url(#ember)" d={round} />
              <path className="map-path" d={way} />
              <path className="map-ring" d={round} />
            </g>
            <path className="map-heads" d={art.heads} />
          </g>
          {drawing.points.map(([a, b], v) => (
            <Vertex
              key={v}
              style={{ transform: `translate(${a}px, ${b}px)` }}
              r={onPath.has(v) && !(packed && graph.depth[v] === 0) ? onWay.r : drawing.node}
              size={onPath.has(v) ? onWay.size : size}
              onLoop={graph.depth[v] === 0}
              onPath={onPath.has(v)}
              far={farness(graph.depth[v], deepest)}
            >
              {v}
            </Vertex>
          ))}
        </svg>
        {/* On a sheet of its own, so that the drawing need not be painted again at every frame. */}
        <svg className="map-sheet" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} aria-hidden="true">
          <g ref={runnerRef} transform={`translate(${drawing.points[x][0]} ${drawing.points[x][1]})`}>
            <circle r={onWay.r + 5} />
          </g>
        </svg>
      </div>

      <div className="capsule">
        <div className="equation" role="group" aria-label="The map and its starting number">
          <span className="rule">
            <var>x</var> <MapsTo />{" "}
            <span className="term">
              <Dial name="Multiplier k" value={k} min={1} max={Math.max(1, m - 1)} quiet={k === 1} onChange={(v) => change({ k: v })} />
              <var>x</var>
              <Dial name="Exponent n" value={n} min={1} max={MAX_N} quiet={n === 1} raised onChange={(v) => change({ n: v })} />
            </span>{" "}
            <span>mod</span>{" "}
            <Dial name="Modulus m" value={m} min={2} max={MAX_M} onChange={(v) => change({ m: v })} />
          </span>
          <span className="from">
            <span>from</span>{" "}
            <Dial name="Starting number x" value={x} min={0} max={m - 1} onChange={(v) => change({ x: v })} />
          </span>
        </div>
      </div>

      <div className="explorer-words">
        <Steps path={orbit.path} tail={orbit.tail} listRef={stepsRef} />
        <p className="readout" aria-live="polite">
          <Readout k={k} n={n} m={m} x={x} tail={orbit.tail} period={orbit.period} loopOfOne={orbitOf(graph.next, 1 % m).period} />
        </p>
      </div>

      <div className="presets" role="group" aria-label="Maps to try">
        {PRESETS.map((p) => {
          const s = p.state;
          const on = s.k === k && s.n === n && s.m === m;
          return (
            <button key={p.note} type="button" aria-pressed={on} onClick={() => change(s)}>
              <span className="formula">
                {s.k === 1 ? "" : s.k}
                <var>x</var>
                {s.n === 1 ? "" : <sup>{s.n}</sup>} mod {s.m}
              </span>
              <span className="note">{p.note}</span>
            </button>
          );
        })}
      </div>

      <p className="caption">
        Every number from 0 to {m - 1}, with an arrow to where the rule sends it. The discs are on a loop, and the
        plain numbers are on their way into one. <span className="how">Pick any number to follow it. </span>
        {essayLink && <Link href={routes.essay}>Why every start ends in a loop</Link>}
      </p>
    </div>
  );
}

function Readout({
  k,
  n,
  m,
  x,
  tail,
  period,
  loopOfOne,
}: State & { tail: number; period: number; loopOfOne: number }) {
  const steps = `${tail} step${tail === 1 ? "" : "s"}`;
  const main =
    tail === 0
      ? period === 1
        ? `${x} maps to itself and never moves.`
        : `${x} is already on a loop, and comes back every ${period} steps.`
      : period === 1
        ? `After ${steps} it lands on a number that maps to itself, and stays.`
        : `After ${steps} it joins a loop of ${period} and never leaves.`;

  if (n !== 1 || gcd(k, m) !== 1) return <>{main}</>;
  const half = loopOfOne % 2 === 0 ? gcd(powMod(k, loopOfOne / 2, m) - 1, m) : 1;
  return (
    <>
      {main} With <var>n</var> = 1, the loop through 1 has length {loopOfOne}, which is the number Shor&rsquo;s
      algorithm finds on a quantum computer.
      {half > 1 && half < m && (
        <>
          {" "}
          From it you get {m} = {Math.min(half, m / half)} × {Math.max(half, m / half)}.
        </>
      )}
    </>
  );
}
