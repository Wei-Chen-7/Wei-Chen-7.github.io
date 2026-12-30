"use client";

import data from "@/lib/figure-data.json";
import { useWidth } from "./useWidth";

const { J_CH, J_HH, truth } = data.nmr.methanol;
const FROM = -5;
const TO = 30;
const BAND = 88;
const ROW = BAND + 62;

/** Sixty fits of one methanol spectrum: one coupling is measured, the other is made up. */
export default function StartsStrip() {
  const [ref, width] = useWidth<HTMLDivElement>(980);
  const small = width < 480;
  const height = 2 * ROW + 56;
  const x = (hz: number) => 8 + ((hz - FROM) / (TO - FROM)) * (width - 16);
  const rows = [
    {
      name: "Carbon to proton",
      values: J_CH.map((v) => v - truth.J_CH),
      note: small ? "All 60 fits are right" : "All 60 fits land on the true value",
    },
    { name: "Proton to proton", values: J_HH.map((v) => v - truth.J_HH), note: "60 fits, 60 answers" },
  ];

  return (
    <div ref={ref} className="chart">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        width={width}
        height={height}
        role="img"
        aria-label={`Errors of 60 least-squares fits. The carbon to proton coupling comes back within 0.0001 hertz of the truth every time. The proton to proton coupling comes back anywhere from ${(J_HH[0] - truth.J_HH).toFixed(1)} to ${(J_HH[J_HH.length - 1] - truth.J_HH).toFixed(1)} hertz away from it.`}
      >
        {rows.map((r, i) => {
          const top = i * ROW + 18;
          return (
            <g key={r.name}>
              <text className="name" x={0} y={top}>
                {r.name}
              </text>
              <text className="soft" x={0} y={top + 21}>
                {r.note}
              </text>
              <line className="axis" x1={x(FROM)} x2={x(TO)} y1={top + 38 + BAND} y2={top + 38 + BAND} />
              <line className="truth" x1={x(0)} x2={x(0)} y1={top + 34} y2={top + 38 + BAND} />
              {r.values.map((v, j) => (
                <circle
                  key={j}
                  className="speck"
                  cx={x(v)}
                  cy={top + 46 + ((j * 0.6180339887) % 1) * (BAND - 16)}
                  r={4.5}
                />
              ))}
            </g>
          );
        })}
        {[-5, 0, 5, 10, 15, 20, 25, 30].map((t) => (
          <text
            key={t}
            className="tick"
            x={x(t)}
            y={height - 30}
            textAnchor={t === FROM ? "start" : t === TO ? "end" : "middle"}
          >
            {t < 0 ? `−${-t}` : t}
          </text>
        ))}
        <text className="tick" x={width / 2} y={height - 5} textAnchor="middle">
          Fitted value minus the true one, Hz
        </text>
      </svg>
    </div>
  );
}
