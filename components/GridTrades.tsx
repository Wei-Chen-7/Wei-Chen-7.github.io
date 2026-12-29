"use client";

import { useRef, useState } from "react";
import { GRIDS, SIDE, trade } from "@/lib/fillings";

const MANY = GRIDS.length;
const ROW = Math.sqrt(MANY); // 169 = 13 × 13
const PITCH = 12; // from one dot to the next

/** The place of a grid's dot. The walk goes to and fro, so the next grid is always the dot beside it. */
const dot = (i: number): [number, number] => {
  const [row, along] = [Math.floor(i / ROW), i % ROW];
  return [(row % 2 ? ROW - 1 - along : along) * PITCH + PITCH / 2, row * PITCH + PITCH / 2];
};
const STEPS: Record<string, number> = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: ROW, PageDown: -ROW, Home: -MANY, End: MANY };

/**
 * Every filling of the 4 × 4 grid. Two consecutive numbers can trade places
 * unless they touch, and all 169 grids can be reached that way.
 */
export default function GridTrades() {
  const [grid, setGrid] = useState(0);
  const [seen, setSeen] = useState<ReadonlySet<number>>(() => new Set([0]));
  const [over, setOver] = useState<number | null>(null); // the number pointed at
  const [last, setLast] = useState({ beat: 0, pair: 0, stuck: 0 }); // the lower number of the last trade, or the one that could not
  const [stop, setStop] = useState(5); // the number that the tab key leads to
  const board = useRef<HTMLDivElement>(null);
  const map = useRef<SVGSVGElement>(null);

  const partner = (v: number): number | null => (trade(grid, v) !== null ? v + 1 : trade(grid, v - 1) !== null ? v - 1 : null);
  const go = (to: number) => {
    setGrid(to);
    setSeen((s) => (s.has(to) ? s : new Set(s).add(to)));
  };
  const press = (v: number) => {
    const other = partner(v);
    const pair = other === null ? 0 : Math.min(v, other);
    setLast(({ beat }) => ({ beat: beat + 1, pair, stuck: other === null ? v : 0 }));
    if (pair) go(trade(grid, pair)!);
  };
  const jump = (to: number) => {
    if (to === grid) return;
    setLast(({ beat }) => ({ beat: beat + 1, pair: 0, stuck: 0 }));
    go(to);
  };
  const scrub = (e: React.PointerEvent) => {
    if (e.type === "pointermove" && e.pointerType !== "mouse" && !e.buttons) return;
    const box = map.current!.getBoundingClientRect();
    const [col, row] = [(e.clientX - box.left) / box.width, (e.clientY - box.top) / box.height].map((t) =>
      Math.min(ROW - 1, Math.max(0, Math.floor(t * ROW)))
    );
    jump(row * ROW + (row % 2 ? ROW - 1 - col : col));
  };
  const key = (e: React.KeyboardEvent) => {
    if (!(e.key in STEPS)) return;
    e.preventDefault();
    jump(Math.min(MANY - 1, Math.max(0, grid + STEPS[e.key])));
  };
  /** On the grid itself the arrow keys go to the number beside. */
  const roam = (e: React.KeyboardEvent) => {
    const way = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] }[e.key];
    if (!way) return;
    e.preventDefault();
    const cell = GRIDS[grid][stop - 1];
    const [row, col] = [Math.floor(cell / SIDE) + way[0], (cell % SIDE) + way[1]];
    if (row < 0 || row >= SIDE || col < 0 || col >= SIDE) return;
    const next = GRIDS[grid].indexOf(row * SIDE + col);
    (board.current!.children[next] as HTMLElement).focus();
  };

  const lit = over && partner(over);
  const { beat, pair, stuck } = last;

  return (
    <div className="trades">
      <div
        ref={board}
        className={pair ? "trades-grid" : "trades-grid quick"}
        role="group"
        aria-label={`A ${SIDE} by ${SIDE} grid holding the numbers 1 to 16`}
        onKeyDown={roam}
      >
        {GRIDS[grid].map((cell, i) => {
          const v = i + 1;
          const other = partner(v);
          const [row, col] = [Math.floor(cell / SIDE), cell % SIDE];
          const names = [
            i > 7 ? "dark" : "pale",
            pair && (v === pair || v === pair + 1) ? `swap-${beat % 2}` : v === stuck ? `stuck-${beat % 2}` : "",
            lit && (v === over || v === lit) ? "lit" : "",
          ];
          return (
            <button
              key={v}
              type="button"
              className={names.filter(Boolean).join(" ")}
              style={{ "--n": i, "--x": col, "--y": row } as React.CSSProperties}
              tabIndex={v === stop ? 0 : -1}
              aria-disabled={other === null}
              aria-label={`${v}, row ${row + 1}, column ${col + 1}, ${other === null ? "cannot trade" : `trades places with ${other}`}`}
              onClick={() => press(v)}
              onPointerEnter={(e) => e.pointerType === "mouse" && setOver(v)}
              onPointerLeave={() => setOver(null)}
              onFocus={(e) => {
                setStop(v);
                if (e.currentTarget.matches(":focus-visible")) setOver(v);
              }}
              onBlur={() => setOver(null)}
            >
              <b>{v}</b>
            </button>
          );
        })}
      </div>
      <div className="trades-bar">
        <svg
          ref={map}
          viewBox={`0 0 ${ROW * PITCH} ${ROW * PITCH}`}
          tabIndex={0}
          role="slider"
          aria-label="Which grid"
          aria-valuemin={1}
          aria-valuemax={MANY}
          aria-valuenow={grid + 1}
          aria-valuetext={`Grid ${grid + 1} of ${MANY}`}
          onPointerDown={(e) => {
            map.current!.setPointerCapture(e.pointerId);
            scrub(e);
          }}
          onPointerMove={scrub}
          onKeyDown={key}
        >
          <Dots of={GRIDS.map((_, i) => i)} className="all" />
          <Dots of={[...seen]} className="seen" />
          <circle className={pair ? "trades-here" : "trades-here quick"} r={4.8} style={{ transform: `translate(${dot(grid)[0]}px, ${dot(grid)[1]}px)` }} />
        </svg>
        <p>
          <strong>
            {grid + 1}
            <small> of {MANY}</small>
          </strong>
          <span aria-live="polite">
            {stuck
              ? stuck === 1 || stuck === 16
                ? `${stuck} never leaves its corner.`
                : `${stuck} touches ${stuck - 1} and ${stuck + 1}, so it has to stay.`
              : pair
                ? `${pair} and ${pair + 1} traded places.`
                : "Press a number, or run along the dots."}
          </span>
        </p>
      </div>
    </div>
  );
}

function Dots({ of, className }: { of: number[]; className: string }) {
  return <path className={className} d={of.map((i) => `M${dot(i).join(" ")}h0`).join("")} />;
}
