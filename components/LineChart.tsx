"use client";

import { useState } from "react";
import { useWidth } from "./useWidth";

/** Ember for the line the chart is about, greys for the ones it is compared with. */
export type Tone = "hot" | "ink" | "mid" | "soft";
export type Series = {
  name: string;
  tone: Tone;
  points: [number, number][];
  /** Tells two lines of one colour apart. */
  dash?: boolean;
  /** Half-height of the shaded band around each point. */
  spread?: number[];
};
type Axis = { label: string; from: number; to: number; log?: boolean; ticks: number[] };

type Props = {
  /** What the height of the line measures. Names and labels may mark variables as *p*. */
  title: string;
  x: Axis & { /** Print a value e as 10 to the e. */ powers?: boolean };
  y: Axis;
  series: Series[];
  /** Horizontal lines worth comparing with. */
  marks?: { at: number; label: string }[];
  digits?: number;
  height?: number;
  /** The finding in one sentence, for anyone who cannot see the lines. */
  summary: string;
};

const DASH = "7 6";
const cents = (v: number) => Math.round(v * 100) / 100;

/** Sets the parts between asterisks as variables: "Size of the prime *p*". */
const rich = (text: string, svg = false) =>
  text.split("*").map((t, i) =>
    i % 2 === 0 ? (
      t
    ) : svg ? (
      <tspan key={i} className="var">
        {t}
      </tspan>
    ) : (
      <var key={i}>{t}</var>
    )
  );

/**
 * Lines over a quiet grid. The same numbers can be read three ways: labels at the
 * ends of the lines, a crosshair under the pointer or the arrow keys, and a
 * table underneath.
 */
export default function LineChart({ title, x, y, series, marks = [], digits = 3, height = 400, summary }: Props) {
  const [ref, width] = useWidth<HTMLDivElement>(860);
  const [at, setAt] = useState<number | null>(null);

  const roomy = width >= 620;
  const several = series.length > 1;
  const longest = Math.max(...series.map((s) => s.name.replaceAll("*", "").length));
  const pad = { top: 18, right: roomy && several ? 18 + longest * 7.8 : 12, bottom: 54, left: 52 };
  const inner = { w: width - pad.left - pad.right, h: height - pad.top - pad.bottom };

  const place = (a: Axis, v: number) =>
    a.log ? Math.log(v / a.from) / Math.log(a.to / a.from) : (v - a.from) / (a.to - a.from);
  // Rounded, because logarithms differ in their last digit from one browser to
  // the next, and the page is first drawn on another machine.
  const px = (v: number) => cents(pad.left + place(x, v) * inner.w);
  const py = (v: number) => cents(pad.top + (1 - Math.min(1, Math.max(0, place(y, v)))) * inner.h);
  const path = (p: [number, number][]) => "M" + p.map(([a, b]) => `${px(a)} ${py(b)}`).join("L");

  // On a phone, keep every second or third label so that none of them touch.
  const gap = (px(x.ticks[x.ticks.length - 1]) - px(x.ticks[0])) / (x.ticks.length - 1);
  const every = Math.max(1, Math.ceil(44 / gap));
  const xTicks = x.ticks.filter((_, i) => (x.ticks.length - 1 - i) % every === 0);

  const stops = series[0].points.map((p) => p[0]);
  const show = (v: number) => (v === 0 ? "0" : v.toFixed(digits));

  // Names at the line ends, nudged apart where they would touch.
  const ends = series
    .map((s) => ({ s, y: py(s.points[s.points.length - 1][1]) }))
    .sort((a, b) => a.y - b.y);
  for (let i = 1; i < ends.length; i++) ends[i].y = Math.max(ends[i].y, ends[i - 1].y + 20);
  const over = ends[ends.length - 1].y - (pad.top + inner.h + 4);
  if (over > 0) for (const e of ends) e.y -= over;

  const aim = (e: React.PointerEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const where = ((e.clientX - box.left) / box.width) * width;
    let best = 0;
    stops.forEach((v, i) => {
      if (Math.abs(px(v) - where) < Math.abs(px(stops[best]) - where)) best = i;
    });
    setAt(best);
  };
  const key = (e: React.KeyboardEvent) => {
    const last = stops.length - 1;
    const now = at ?? last;
    const next =
      e.key === "ArrowRight" ? now + 1 : e.key === "ArrowLeft" ? now - 1 : e.key === "Home" ? 0 : e.key === "End" ? last : null;
    if (e.key === "Escape") setAt(null);
    if (next === null) return;
    e.preventDefault();
    setAt(Math.min(last, Math.max(0, next)));
  };

  const tick = (v: number) =>
    x.powers ? (
      <>
        10<tspan className="up" dy="-6">{v}</tspan>
      </>
    ) : (
      String(v)
    );

  return (
    <div className="line-chart">
      <p className="chart-title">{rich(title)}</p>
      {several && !roomy && (
        <ul className="legend">
          {series.map((s) => (
            <li key={s.name}>
              <Key {...s} /> <span>{rich(s.name)}</span>
            </li>
          ))}
        </ul>
      )}
      <div ref={ref} className="chart">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          width={width}
          height={height}
          role="img"
          aria-label={summary}
          tabIndex={0}
          onPointerMove={aim}
          onPointerDown={aim}
          onPointerLeave={() => setAt(null)}
          onFocus={() => setAt((i) => i ?? stops.length - 1)}
          onBlur={() => setAt(null)}
          onKeyDown={key}
        >
          <rect width={width} height={height} fill="transparent" />
          {y.ticks.map((v) => (
            <g key={v}>
              <line className="grid" x1={pad.left} x2={pad.left + inner.w} y1={py(v)} y2={py(v)} />
              <text className="tick" x={pad.left - 10} y={py(v) + 5} textAnchor="end">
                {v}
              </text>
            </g>
          ))}
          {xTicks.map((v) => (
            <text key={v} className="tick" x={px(v)} y={pad.top + inner.h + 24} textAnchor="middle">
              {tick(v)}
            </text>
          ))}
          <text className="tick" x={pad.left + inner.w / 2} y={height - 4} textAnchor="middle">
            {rich(x.label, true)}
          </text>

          {marks.map((m) => (
            <g key={m.label}>
              <line className="mark" x1={pad.left} x2={pad.left + inner.w} y1={py(m.at)} y2={py(m.at)} />
              <text className="tick" x={pad.left + inner.w} y={py(m.at) - 8} textAnchor="end">
                {rich(m.label, true)}
              </text>
            </g>
          ))}

          {series.map((s) =>
            s.spread ? (
              <path
                key={s.name}
                className={`band ${s.tone}`}
                d={
                  path(s.points.map(([a, b], i) => [a, b + s.spread![i]])) +
                  "L" +
                  path(s.points.map(([a, b], i) => [a, b - s.spread![i]] as [number, number]).reverse()).slice(1) +
                  "Z"
                }
              />
            ) : null
          )}
          {series.map((s) => (
            <path key={s.name} className={`trace ${s.tone}`} strokeDasharray={s.dash ? DASH : undefined} d={path(s.points)} />
          ))}
          {!several &&
            series[0].points.map(([a, b]) => (
              <circle key={a} className={`dot ${series[0].tone}`} cx={px(a)} cy={py(b)} r={4.5} />
            ))}
          {several &&
            roomy &&
            ends.map(({ s, y: b }) => (
              <text key={s.name} className="value" x={pad.left + inner.w + 12} y={cents(b + 5)}>
                {rich(s.name, true)}
              </text>
            ))}

          {at !== null && (
            <g>
              <line className="cross" x1={px(stops[at])} x2={px(stops[at])} y1={pad.top} y2={pad.top + inner.h} />
              {series.map((s) => (
                <circle key={s.name} className={`dot ${s.tone}`} cx={px(stops[at])} cy={py(s.points[at][1])} r={5} />
              ))}
            </g>
          )}
        </svg>
        {at !== null && (
          <div
            className={`tip ${px(stops[at]) > width * 0.55 ? "left" : ""}`.trim()}
            style={{ left: px(stops[at]), top: pad.top }}
          >
            <p>
              {rich(x.label.replace(/ \(.*\)$/, ""))}{" "}
              {x.powers ? (
                <>
                  10<sup>{stops[at]}</sup>
                </>
              ) : (
                stops[at]
              )}
            </p>
            {series.map((s) => (
              <p key={s.name}>
                <Key {...s} />
                <strong>
                  {show(s.points[at][1])}
                  {s.spread && ` ± ${show(s.spread[at])}`}
                </strong>
                {several && <span>{rich(s.name)}</span>}
              </p>
            ))}
          </div>
        )}
      </div>
      <details className="numbers">
        <summary>Show the numbers</summary>
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th scope="col">{rich(x.label)}</th>
                {series.map((s) => (
                  <th key={s.name} scope="col">
                    {rich(s.name)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {stops.map((v, i) => (
                <tr key={v}>
                  <th scope="row">
                    {x.powers ? (
                      <>
                        10<sup>{v}</sup>
                      </>
                    ) : (
                      v
                    )}
                  </th>
                  {series.map((s) => (
                    <td key={s.name}>
                      {show(s.points[i][1])}
                      {s.spread && ` ± ${show(s.spread[i])}`}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}

/** The little stroke that says which line a name belongs to. */
function Key({ tone, dash }: { tone: Tone; dash?: boolean }) {
  return (
    <svg className="key" viewBox="0 0 18 8" aria-hidden="true">
      <path className={`trace ${tone}`} strokeDasharray={dash ? "5 4" : undefined} d="M1 4h16" />
    </svg>
  );
}
