"use client";

import { useEffect, useRef, useState } from "react";
import Segmented from "./Segmented";
import { follow } from "@/lib/hand";
import { calm } from "@/lib/motion";
import { watch } from "@/lib/sight";
import { MOVES, brief, keptLines, partWay, sayKept, type Matrix } from "@/lib/pictures";

const UNIT = 52; // one step of the lattice, in the units of the drawing
const REACH = 24; // how far the lattice goes, in steps
const VIEW = { viewBox: "-400 -170 800 340", preserveAspectRatio: "xMidYMid slice" };
const [THERE, BACK] = [900, 320]; // a move, and the return from the one before it, ms
const FIRST = 1; // the move it opens with
const ROOM = [5, 2.6]; // how far an arrow can be pulled, where there is room for that
const NEAR = 30; // how near to its tip takes hold of an arrow, CSS pixels
const ARROWS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };

const LATTICE = Array.from({ length: 2 * REACH + 1 }, (_, i) => i - REACH)
  .map((i) => `M${i} ${-REACH}V${REACH}M${-REACH} ${i}H${REACH}`)
  .join("");

/** Screen coordinates run downwards, the plane's do not. */
const place = ([[a, b], [c, d]]: Matrix) =>
  `matrix(${[a, -c, b, -d, 0, 0].map((v) => Math.round(v * UNIT * 1000) / 1000).join(" ")})`;
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (2 - 2 * t) ** 3 / 2);

/** Eigen Rush in one tile: pull the arrows, or pick a move, and see which lines the plane leaves in place. */
export default function PlaneMoves() {
  const [matrix, setMatrix] = useState<Matrix>(MOVES[FIRST].matrix);
  const [chosen, setChosen] = useState(FIRST); // -1 once an arrow has been pulled
  const [used, setUsed] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  const now = useRef({ frame: 0, matrix });
  now.current.matrix = matrix;

  /** Go back to where nothing has moved, then make the move. */
  const play = (next: number) => {
    const run = now.current;
    setChosen(next);
    cancelAnimationFrame(run.frame);
    if (calm()) return setMatrix(MOVES[next].matrix);
    const from = run.matrix;
    const back = from.flat().join() === "1,0,0,1" ? 0 : BACK;
    let start = 0;
    const tick = (time: number) => {
      start ||= time;
      const past = time - start;
      setMatrix(past < back ? partWay(from, 1 - ease(past / back)) : partWay(MOVES[next].matrix, ease(Math.min(1, (past - back) / THERE))));
      if (past < back + THERE) run.frame = requestAnimationFrame(tick);
    };
    run.frame = requestAnimationFrame(tick);
  };

  // The first move waits until somebody can see it.
  useEffect(() => {
    const run = now.current;
    if (calm()) return;
    setMatrix([[1, 0], [0, 1]]);
    const stop = watch(
      stage.current!,
      (seen) => {
        if (!seen) return;
        stop();
        play(FIRST);
      },
      "-24% 0px" // well inside the window
    );
    return () => {
      stop();
      cancelAnimationFrame(run.frame);
    };
  }, []);

  /** How many CSS pixels one step of the lattice takes. The drawing fills the stage, and what is too much is cut off. */
  const step = () => Math.max(stage.current!.clientWidth / 800, stage.current!.clientHeight / 340) * UNIT;

  /** An arrow is one column of the matrix. Its tip keeps to tenths, and holds on a little to whole numbers. */
  const pull = (arrow: 0 | 1, to: number[]) => {
    cancelAnimationFrame(now.current.frame);
    const wide = stage.current!.clientWidth / 2 / step();
    const [p, q] = to.map((v, i) => {
      const room = i ? ROOM[1] : Math.min(ROOM[0], Math.floor(wide * 5 - 2) / 5);
      const inside = Math.min(room, Math.max(-room, v));
      return Math.abs(inside - Math.round(inside)) < 0.13 ? Math.round(inside) : Math.round(inside * 10) / 10;
    });
    setMatrix(([[a, b], [c, d]]) => (arrow ? [[a, p], [c, q]] : [[p, b], [q, d]]));
    setChosen(-1);
    setUsed(true);
  };
  useEffect(() => {
    const el = stage.current!;
    let held: 0 | 1 | null = null;
    const inPlane = (x: number, y: number) => [(x - el.clientWidth / 2) / step(), (el.clientHeight / 2 - y) / step()];
    const nearest = (x: number, y: number) => {
      const [p, q] = inPlane(x, y);
      const [[a, b], [c, d]] = now.current.matrix;
      const [first, second] = [Math.hypot(p - a, q - c), Math.hypot(p - b, q - d)];
      return Math.min(first, second) * step() > NEAR ? null : first < second ? 0 : 1;
    };
    return follow(el, {
      holds: (x, y) => nearest(x, y) !== null,
      down: (x, y) => {
        held = nearest(x, y);
        if (held !== null) el.dataset.hand = "closed";
      },
      move: (x, y) => held !== null && pull(held, inPlane(x, y)),
      up: () => (el.dataset.hand = ""),
      hover: (at) => (el.dataset.hand = at && nearest(...at) !== null ? "open" : ""),
    });
  }, []);
  const key = (arrow: 0 | 1) => (e: React.KeyboardEvent) => {
    const by = ARROWS[e.key];
    if (!by) return;
    e.preventDefault();
    const far = e.shiftKey ? 1 : 0.2;
    const old = [matrix[0][arrow], matrix[1][arrow]];
    pull(arrow, [old[0] + far * by[0], old[1] + far * by[1]]);
  };

  const kept = keptLines(matrix);
  const words = sayKept(matrix);

  return (
    <div className="plane">
      <div className="plane-stage" ref={stage}>
        <svg {...VIEW} className="ground" aria-hidden="true">
          <g transform={place(matrix)}>
            <path className="lattice" d={LATTICE} />
            <path className="unit" d="M0 0H1V1H0Z" />
          </g>
          {kept !== "all" &&
            kept.map(({ angle }, i) => <path key={i} className="kept" d="M-900 0H900" transform={`rotate(${-angle})`} />)}
        </svg>
        <svg {...VIEW} role="group" aria-label={`A square lattice, moved by a matrix. ${words}`}>
          {([1, 0] as const).map((arrow) => {
            const [x, y] = [matrix[0][arrow], matrix[1][arrow]];
            const long = Math.hypot(x, y);
            return (
              <g
                key={arrow}
                className={arrow ? "arrow second" : "arrow"}
                tabIndex={0}
                role="slider"
                aria-label={`Where the ${arrow ? "second" : "first"} arrow ends`}
                aria-valuemin={-ROOM[0]}
                aria-valuemax={ROOM[0]}
                aria-valuenow={x}
                aria-valuetext={`${brief(x)} across, ${brief(y)} up`}
                onKeyDown={key(arrow)}
              >
                <path d={`M0 0L${x * UNIT} ${-y * UNIT}`} />
                {long > 0.3 && (
                  <path d="M-9 -7L0 0L-9 7" transform={`translate(${x * UNIT} ${-y * UNIT}) rotate(${(-Math.atan2(y, x) * 180) / Math.PI})`} />
                )}
                <circle cx={x * UNIT} cy={-y * UNIT} r={13} />
              </g>
            );
          })}
        </svg>
        <p className={used ? "hint done" : "hint"} aria-hidden="true">
          Pull an arrow
        </p>
      </div>
      <div className="plane-bar">
        <Segmented
          label="What the matrix does"
          options={MOVES.map((m, i) => ({ value: i, label: m.name }))}
          value={chosen}
          onChange={(next) => {
            setUsed(true);
            play(next);
          }}
        />
        <p aria-live="polite">{words}</p>
        <span className="matrix" role="img" aria-label={`The matrix ${matrix.flat().map(brief).join(", ")}`}>
          {matrix.flat().map((v, i) => (
            <i key={i}>{brief(v)}</i>
          ))}
        </span>
      </div>
    </div>
  );
}
