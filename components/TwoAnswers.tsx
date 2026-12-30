"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import data from "@/lib/figure-data.json";
import { fitFrom } from "@/lib/fit";
import { follow } from "@/lib/hand";
import { useWidth } from "./useWidth";

const { posterior } = data.nmr;
const FROM = posterior.from;
const TO = FROM + (posterior.density.length - 1) * posterior.step;
const PEAK = Math.max(...posterior.density);
const KEYS: Record<string, number> = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -10, PageUp: 10, Home: -TO, End: TO };

/* The curve is saved every half degree. Its logarithm bends slowly, so a cubic
 * through the logarithms fills in the points between. */
const CURVE: [number, number][] = posterior.density.flatMap((d, i, all) => {
  const angle = FROM + i * posterior.step;
  const here: [number, number][] = [[angle, d]];
  if (i > 0 && i < all.length - 2 && Math.max(d, all[i + 1]) > PEAK * 1e-4) {
    const [a, b, c, e] = [i - 1, i, i + 1, i + 2].map((j) => Math.log(all[j]));
    for (const t of [0.25, 0.5, 0.75]) {
      const v = b + (t * (c - a + t * (2 * a - 5 * b + 4 * c - e + t * (3 * b - a - 3 * c + e)))) / 2;
      here.push([angle + t * posterior.step, Math.exp(v)]);
    }
  }
  return here;
});

/**
 * One spectrum, two field directions that explain it equally well. Above, the
 * odds the network gives each angle; below, what a least-squares fit reports
 * from the first guess it is given. The fit runs anew at every move.
 */
export default function TwoAnswers() {
  const [guess, setGuess] = useState(70);
  const [used, setUsed] = useState(false);
  const [live, setLive] = useState(false);
  const fit = useMemo(() => fitFrom(guess), [guess]);
  const [ref, width] = useWidth<HTMLDivElement>(1080);
  const small = width < 720;
  const left = small ? 0 : 248; // room for the names of the two methods
  const top = small ? 104 : 74;
  const base = small ? 268 : 290; // zero line of the density
  const row = small ? 382 : 372; // where the fit takes place
  const axis = row + 58;
  const height = axis + 26;
  const x = (v: number) => Math.round((left + 1 + ((v - FROM) / (TO - FROM)) * (width - left - 2)) * 10) / 10;
  const ticks = width - left < 760 ? [30, 60, 90, 120, 150] : [30, 45, 60, 75, 90, 105, 120, 135, 150];
  const curve = useMemo(
    () => CURVE.map(([a, d]) => `${x(a)} ${(base - (d / PEAK) * (base - top)).toFixed(1)}`).join("L"),
    [width]
  );

  const drawing = useRef({ x, row, handle: 0 });
  drawing.current = { x, row, handle: x(guess) };
  const move = (to: number) => {
    setGuess(Math.min(TO, Math.max(FROM, Math.round(to * 4) / 4)));
    setUsed(true);
  };
  useEffect(() => {
    setLive(true);
    const el = ref.current!;
    const angle = (px: number) => {
      const { x } = drawing.current;
      return FROM + ((px - x(FROM)) / (x(TO) - x(FROM))) * (TO - FROM);
    };
    return follow(el, {
      holds: (px, py) => Math.hypot(px - drawing.current.handle, py - drawing.current.row) < 34,
      down: (px) => move(angle(px)),
      move: (px) => move(angle(px)),
      up() {},
      hover: (at) => at && at[0] > drawing.current.x(FROM) - 12 && move(angle(at[0])),
    });
  }, [ref]);

  const [answer, bar] = [x(fit.angle), x(FROM + fit.half) - x(FROM)];
  // The way there hangs on the last digits, which are not the same on every machine: only a browser draws it.
  const steps = live ? fit.path.map((a) => `M${x(Math.min(TO, Math.max(FROM, a)))} ${row}h0`).join("") : "";
  const found = `${fit.angle.toFixed(1)}° ± ${fit.half.toFixed(1)}°`;
  const [one, other] = posterior.modes;

  return (
    <div ref={ref} className="chart fit">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        width={width}
        height={height}
        role="group"
        aria-label={`The network puts ${pct(one.mass)} on an angle near ${one.mean.toFixed(1)} degrees and ${pct(other.mass)} near ${other.mean.toFixed(1)} degrees. A least-squares fit reports only one of them, and its first guess decides which.`}
      >
        <defs>
          <linearGradient id="odds" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" className="odds-top" />
            <stop offset="1" className="odds-end" />
          </linearGradient>
        </defs>
        {ticks.map((t) => (
          <g key={t}>
            <line className="grid" x1={x(t)} x2={x(t)} y1={base} y2={axis} />
            <text className="tick" x={x(t)} y={axis + 22} textAnchor={t === FROM ? "start" : t === TO ? "end" : "middle"}>
              {t}°
            </text>
          </g>
        ))}

        <path fill="url(#odds)" d={`M${x(FROM)} ${base}L${curve}L${x(TO)} ${base}Z`} />
        <path className="trace hot" d={`M${curve}`} />
        <line className="axis" x1={x(FROM)} x2={x(TO)} y1={base} y2={base} />

        <text className="name" x={0} y={small ? 14 : base - 34}>
          The network
        </text>
        <text className="soft" x={0} y={small ? 34 : base - 12}>
          Both answers, with their odds
        </text>
        {posterior.modes.map((m, i) => (
          <g key={i} textAnchor="middle">
            <text className={small ? "big small" : "big"} x={x(m.mean)} y={top - (small ? 32 : 34)}>
              {m.mean.toFixed(1)}°
            </text>
            <text className="soft" x={x(m.mean)} y={top - 12}>
              {pct(m.mass)}
            </text>
          </g>
        ))}

        <text className="name rim" x={0} y={small ? base + 30 : row - 4}>
          A least-squares fit
        </text>
        <text className="soft rim" x={0} y={small ? base + 50 : row + 18}>
          One answer, set by its first guess
        </text>
        <line className="hair" x1={x(FROM)} x2={x(TO)} y1={row} y2={row} />
        <path className="footsteps" d={steps} />
        <g className="answer" style={{ transform: `translateX(${answer}px)` }}>
          <path className="bar-line" d={`M${-bar} ${row}H${bar}M${-bar} ${row - 6}v12M${bar} ${row - 6}v12`} />
          <circle className="dot ink" cy={row} r={small ? 3.5 : 5} />
          <text className="value rim" y={row + 34} textAnchor="middle">
            {found}
          </text>
        </g>
        <g
          className="handle"
          tabIndex={0}
          role="slider"
          aria-label="First guess of the angle"
          aria-valuemin={FROM}
          aria-valuemax={TO}
          aria-valuenow={Math.round(guess)}
          aria-valuetext={`${Math.round(guess)} degrees. The fit reports ${fit.angle.toFixed(1)} plus or minus ${fit.half.toFixed(1)} degrees.`}
          transform={`translate(${x(guess)} ${row})`}
          onKeyDown={(e) => {
            if (!(e.key in KEYS)) return;
            e.preventDefault();
            move(Math.round(guess) + KEYS[e.key] * (e.shiftKey ? 10 : 1));
          }}
        >
          <circle r={14} />
          <path d="M-3.5 -4.5L-8 0L-3.5 4.5M3.5 -4.5L8 0L3.5 4.5" />
          <text className="soft rim" y={-26} textAnchor={guess < FROM + 12 ? "start" : guess > TO - 12 ? "end" : "middle"}>
            {used ? `first guess ${Math.round(guess)}°` : "move the first guess"}
          </text>
        </g>
      </svg>
    </div>
  );
}

const pct = (v: number) => `${Math.round(v * 100)}%`;
