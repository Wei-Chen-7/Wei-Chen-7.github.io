"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Segmented from "./Segmented";
import { follow } from "@/lib/hand";
import { grover } from "@/lib/pictures";

const SIZES = [8, 16, 32, 64];
const ROUNDS = 9;
const [LEFT, WIDE, DOWN] = [28, 384, 26]; // where the dots begin, how far they go, and from one row to the next
const WIDTH = LEFT + WIDE + 56;
const HEIGHT = ROUNDS * DOWN + 32;
const LARGEST = 21; // the dot of a state that is certain
const KEYS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

const size = (p: number) => Math.round(LARGEST * Math.sqrt(p) * 100) / 100;
const y = (round: number) => 16 + round * DOWN;
const inside = (v: number, most: number) => Math.min(most, Math.max(0, v));

/** Grover's search, one row per round: the area of a dot is the chance of reading that state. The answer can be hidden anywhere. */
export default function GroverDots() {
  const [states, setStates] = useState(32);
  const [answer, setAnswer] = useState(22);
  const [row, setRow] = useState<number | null>(null); // the round that is pointed at
  const box = useRef<HTMLDivElement>(null);
  const run = useMemo(() => grover(states, answer, ROUNDS), [states, answer]);
  const chance = run.map((p) => p[answer]);
  const best = chance.indexOf(Math.max(...chance.slice(0, Math.ceil(Math.sqrt(states))))); // it comes round again later
  const shown = row ?? best;
  const x = (state: number) => Math.round((LEFT + ((state + 0.5) * WIDE) / states) * 10) / 10;

  const now = useRef(states);
  now.current = states;
  useEffect(() => {
    const el = box.current!;
    const point = (px: number, py: number) => {
      const unit = el.clientWidth / WIDTH;
      setAnswer(inside(Math.floor(((px / unit - LEFT) / WIDE) * now.current), now.current - 1));
      setRow(inside(Math.round((py / unit - 16) / DOWN), ROUNDS));
    };
    return follow(el, { down: point, move: point, up() {}, hover: (at) => (at ? point(...at) : setRow(null)) });
  }, []);

  const others = (skip: number) => Array.from({ length: states }, (_, s) => (s === skip ? "" : `M${x(s)} 0h0`)).join("");
  const words = `After ${shown === 1 ? "one round" : `${shown} rounds`} the answer comes up ${percent(chance[shown])} of the time.`;

  return (
    <div className="grover">
      <div ref={box} className="grover-dots">
        <svg
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          tabIndex={0}
          role="slider"
          aria-label="Which state is the answer"
          aria-valuemin={1}
          aria-valuemax={states}
          aria-valuenow={answer + 1}
          aria-valuetext={`State ${answer + 1} of ${states}. ${words}`}
          onKeyDown={(e) => {
            const by = KEYS[e.key];
            if (!by) return;
            e.preventDefault();
            setAnswer(inside(answer + by[0], states - 1));
            if (by[1]) setRow(inside(shown + by[1], ROUNDS));
          }}
        >
          {run.map((p, k) => (
            <g key={k} transform={`translate(0 ${y(k)})`} className={k === shown ? "best" : undefined}>
              <text x={12} textAnchor="end">
                {k}
              </text>
              <path d={others(answer)} strokeWidth={size(p[(answer + 1) % states])} />
              <path className="hit" d={`M${x(answer)} 0h0`} strokeWidth={size(p[answer])} />
              <text x={WIDTH} textAnchor="end">
                {percent(p[answer])}
              </text>
            </g>
          ))}
        </svg>
      </div>
      <div className="grover-bar">
        <Segmented
          label="How many states"
          options={SIZES.map((v) => ({ value: v, label: v, say: `${v} states` }))}
          value={states}
          onChange={(v) => {
            setAnswer(Math.floor(((answer + 0.5) / states) * v)); // at the same place in the picture
            setStates(v);
            setRow(null);
          }}
        />
        <p aria-live="polite">{words}</p>
      </div>
    </div>
  );
}

function percent(p: number): string {
  return `${p > 0.99 || p < 0.01 ? (p * 100).toFixed(1) : Math.round(p * 100)}%`;
}
