"use client";

import data from "@/lib/figure-data.json";
import { useWidth } from "./useWidth";

const ROWS = [
  { molecule: "formic acid", name: "Formic acid", note: "One proton on the carbon" },
  { molecule: "formaldehyde", name: "Formaldehyde", note: "Two protons" },
  { molecule: "methanol", name: "Methanol", note: "Three protons" },
  { molecule: "benzene", name: "Benzene", note: "Six protons, one carbon-13" },
];
const MAX = 300; // Hz

/** Where each molecule's lines fall when the magnet is gone. */
export default function StickSpectra() {
  const [ref, width] = useWidth<HTMLDivElement>(1080);
  const small = width < 560;
  const left = small ? 2 : 230;
  const row = small ? 116 : 104;
  const tall = 62; // height of the strongest line
  const height = ROWS.length * row + 46;
  const x = (hz: number) => left + (hz / MAX) * (width - left - 4);

  return (
    <div ref={ref} className="chart spectra">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        width={width}
        height={height}
        role="img"
        aria-label="Simulated zero-field spectra. Formic acid has one line at 222.2 hertz, formaldehyde one at 245.9, methanol two, at 141 and 282, and benzene 136 lines, bunched below 25 hertz and around 155."
      >
        <defs>
          <filter id="glow" filterUnits="userSpaceOnUse" x={-40} y={-40} width={width + 80} height={height + 80}>
            <feGaussianBlur stdDeviation={9} result="wide" />
            <feGaussianBlur in="SourceGraphic" stdDeviation={3} />
            <feMerge>
              <feMergeNode in="wide" />
              <feMergeNode />
            </feMerge>
          </filter>
        </defs>
        {(small ? [0, 100, 200, 300] : [0, 50, 100, 150, 200, 250, 300]).map((t) => (
          <text
            key={t}
            className="tick"
            x={x(t)}
            y={ROWS.length * row + 24}
            textAnchor={t === 0 ? "start" : t === MAX ? "end" : "middle"}
          >
            {t === MAX ? "300 Hz" : t}
          </text>
        ))}
        {ROWS.map((r, i) => {
          const lines = data.nmr.spectra.find((s) => s.molecule === r.molecule)!.lines;
          const base = (i + 1) * row - 8;
          const few = lines.length < 5;
          return (
            <g key={r.molecule}>
              <text className="name" x={2} y={small ? base - row + 28 : base - 26}>
                {r.name}
                {small && <tspan className="soft">, {r.note.toLowerCase()}</tspan>}
              </text>
              {!small && (
                <text className="soft" x={2} y={base - 4}>
                  {r.note}
                </text>
              )}
              <line className="axis" x1={x(0)} x2={x(MAX)} y1={base} y2={base} />
              {lines.map(([hz, strength], j) => {
                const line = { x1: x(hz), x2: x(hz), y1: base, y2: base - strength * tall };
                return few ? (
                  <g key={j}>
                    <line className="stick lit" filter="url(#glow)" {...line} />
                    <line className="stick" {...line} />
                  </g>
                ) : (
                  <line key={j} className="stick thin" {...line} />
                );
              })}
              {few &&
                lines.map(([hz, strength]) => (
                  <text key={hz} className="value" x={x(hz) - 14} y={base - strength * tall + 13} textAnchor="end">
                    {(Math.round(hz * 10) / 10).toFixed(1)}
                  </text>
                ))}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
