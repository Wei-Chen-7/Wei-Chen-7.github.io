"use client";

import { memo, useEffect, useRef, useState } from "react";
import TextLink from "./TextLink";
import { RADIUS, halo, ray, type Halo } from "@/lib/halo";
import { buildGraph, orbitOf } from "@/lib/powermap";
import { routes } from "@/lib/content";

/* Squaring mod 89. Its long loop holds ten numbers, each with a tree of seven. */
const graph = buildGraph({ k: 1, n: 2, m: 89 });
const loop = graph.loops.reduce((a, b) => (b.length > a.length ? b : a));
const WIDE = halo(graph, loop, { across: 134, up: 104, gap: 16 });
const TALL = halo(graph, loop, { across: 118, up: 150, gap: 23 });

/* Where the picture starts. A phone only has room for the trees above and below the ring. */
const OPENING = { wide: 6, tall: 80 };

const LAP = 15000; // one trip of the light around the ring, ms; the same number is in globals.css
const STEP = 240; // the spark's time for one step, ms
const REACH = 52; // how near to a number counts as pointing at it
const WORDS = ["", "one step", "two steps", "three steps"];

/** The first screen: a loop drawn as a ring of light, the name inside it, and every number that ends up there. */
export default function LoopHero({ children }: { children: React.ReactNode }) {
  const [start, setStart] = useState<number | null>(null);
  const [lit, setLit] = useState(true);
  const stage = useRef<HTMLElement>(null);
  const light = useRef<HTMLDivElement>(null);
  const wide = orbitOf(graph.next, start ?? OPENING.wide);
  const tall = orbitOf(graph.next, start ?? OPENING.tall);

  /** The drawing on screen now, and the numbers in it that nothing covers. */
  const measure = () => {
    const hero = stage.current!;
    const isTall = window.matchMedia("(max-aspect-ratio: 1 / 1)").matches; // as in globals.css
    const box = hero.querySelector(isTall ? ".halo-back.tall" : ".halo-back.wide")!.getBoundingClientRect();
    const unit = box.width / (2 * RADIUS);
    const { top, left, right } = hero.getBoundingClientRect();
    const foot = hero.querySelector(".hero-foot")!.getBoundingClientRect().top;
    const all = [...(isTall ? TALL : WIDE).beads.values()];
    const beads = all.filter((b) => {
      const x = box.left + (b.x + RADIUS) * unit;
      const y = box.top + (b.y + RADIUS) * unit;
      return x > left + 12 && x < right - 12 && y > top + 64 && y < foot - 14;
    });
    return { box, unit, all, beads, first: isTall ? OPENING.tall : OPENING.wide };
  };

  // The spark runs down the tree. When it arrives, the light sets off from there.
  useEffect(() => {
    const { beads, first } = measure();
    if (start === null && beads.length && !beads.some((b) => b.v === first)) {
      // An unusual window hides the opening number: begin with one that can be seen.
      setStart(beads.reduce((a, b) => (b.depth > a.depth ? b : a)).v);
      return;
    }
    const { path, tail } = orbitOf(graph.next, start ?? first);
    const arrive = () => {
      const { turn } = WIDE.beads.get(path[tail])!;
      light.current!.style.setProperty("--turn", `${turn}deg`); // where it stays for visitors who want less motion
      const lap = light.current!.getAnimations?.().find((a) => (a as CSSAnimation).animationName === "lap");
      if (lap) lap.currentTime = (turn / 360) * LAP;
      setLit(true);
    };
    if (start === null) {
      arrive();
      return;
    }
    setLit(false);
    const timer = setTimeout(arrive, tail * STEP + 60);
    return () => clearTimeout(timer);
  }, [start]);

  const aim = (e: React.PointerEvent | React.MouseEvent) => {
    const { box, unit, beads } = measure();
    const x = (e.clientX - box.left) / unit - RADIUS;
    const y = (e.clientY - box.top) / unit - RADIUS;
    let near = REACH;
    let best: number | null = null;
    for (const b of beads) {
      const d = Math.hypot(b.x - x, b.y - y);
      if (d < near) [near, best] = [d, b.v];
    }
    if (best !== null) setStart(best);
  };

  const another = () => {
    const { all, beads, first } = measure();
    const far = (b: { depth: number; v: number }) => b.depth > 1 && b.v !== (start ?? first);
    const from = beads.some(far) ? beads.filter(far) : all.filter(far);
    setStart(from[Math.floor(Math.random() * from.length)].v);
  };

  return (
    <section
      ref={stage}
      className="stage hero"
      onPointerMove={(e) => e.pointerType === "mouse" && aim(e)}
      onClick={(e) => !(e.target as Element).closest("a, button") && aim(e)}
    >
      <div className="halo">
        <Trees className="wide" of={WIDE} />
        <Trees className="tall" of={TALL} />
        <div className="halo-ring" aria-hidden="true">
          <i className="corona" />
          <i className="glow" />
          <i className="wire" />
        </div>
        <div className={lit ? "halo-light" : "halo-light off"} ref={light} aria-hidden="true">
          <i className="glow" />
          <i className="wire" />
        </div>
      </div>
      <div className="halo-veil" aria-hidden="true" />
      <div className="halo">
        <Trail className="wide" of={WIDE} {...wide} />
        <Trail className="tall" of={TALL} discs {...tall} />
      </div>

      <div className="hero-name">{children}</div>

      <div className="hero-foot wrap">
        {start === null ? (
          <>
            <Story className="wide" {...wide} />
            <Story className="tall" {...tall} />
          </>
        ) : (
          <Story {...wide} />
        )}
        <div className="hero-links">
          <button type="button" className="more" onClick={another}>
            <span>
              Try another<span className="roomy"> number</span>
            </span>
          </button>
          <TextLink href={routes.essay} className="more">
            Why it <span className="roomy">always </span>happens
          </TextLink>
        </div>
      </div>
    </section>
  );
}

function Story({ path, tail, className }: { path: number[]; tail: number; className?: string }) {
  return (
    <p className={className}>
      {tail === 0 ? (
        <>
          <b>{path[0]}</b> is on the ring already. Keep squaring it mod 89 and you come back to it every ten steps.
        </>
      ) : (
        <>
          Start from <b>{path[0]}</b> and keep squaring, mod 89. After {WORDS[tail]} you are on the ring, and you never
          leave it.
        </>
      )}
    </p>
  );
}

const box = `${-RADIUS} ${-RADIUS} ${2 * RADIUS} ${2 * RADIUS}`;
const r1 = (v: number) => Math.round(v * 10) / 10;

/** Every number and its line. Drawn once; the followed path is laid over it. */
const Trees = memo(function Trees({ of, className }: { of: Halo; className: string }) {
  const beads = [...of.beads.values()].sort((a, b) => b.depth - a.depth);
  return (
    <svg
      className={`halo-back ${className}`}
      viewBox={box}
      role="img"
      aria-label="Eighty numbers, each joined to its square mod 89. Ten of them form a ring, and the other seventy hang off it in trees three steps deep."
    >
      {[3, 2, 1].map((d) => (
        <g key={d} className={`d${d}`}>
          <path d={beads.flatMap((b) => (b.depth === d ? ray(of, graph.next, b.v) : [])).join("")} />
          {beads.map((b) =>
            b.depth === d ? (
              <text key={b.v} x={b.x} y={b.y}>
                {b.v}
              </text>
            ) : null
          )}
        </g>
      ))}
    </svg>
  );
});

/**
 * The numbers of the ring stand inside it. On an upright screen the name leaves
 * no room for them there, so each has a disc on the ring, as in every other map.
 */
function Trail({ of, className, discs, path, tail }: { of: Halo; className: string; discs?: boolean; path: number[]; tail: number }) {
  const entry = path[tail];
  return (
    <svg className={`halo-front ${className}`} viewBox={box} aria-hidden="true">
      <g key={path[0]}>
        {path.slice(0, tail).map((v, i) => {
          const b = of.beads.get(v)!;
          const delay = { animationDelay: `${i * STEP}ms` };
          return (
            <g key={v}>
              <path className="spark" d={ray(of, graph.next, v)} pathLength={1} style={delay} />
              <text x={b.x} y={b.y} style={delay}>
                {v}
              </text>
            </g>
          );
        })}
      </g>
      {loop.map((v) => {
        const b = of.beads.get(v)!;
        const inward = discs ? 1 : 1 - 27 / RADIUS;
        return (
          <g key={v} className={v === entry ? "bead entry" : "bead"}>
            <circle cx={b.x} cy={b.y} r={5} />
            <text x={r1(b.x * inward)} y={r1(b.y * inward)}>
              {v}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
