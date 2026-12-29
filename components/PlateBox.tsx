"use client";

import { useMemo, useState } from "react";
import FluidMap from "./FluidMap";
import { capital, describeLoops } from "./MapPicture";
import Plate from "./Plate";
import Segmented from "./Segmented";
import { Chosen } from "./Specimen";
import Steps from "./Steps";
import { buildGraph, orbitOf } from "@/lib/powermap";

/**
 * One map with all of its numbers, and a sheet of small ones to choose from.
 * The first sheet comes with the page, the others are drawn when they are asked for.
 */
export default function PlateBox({ powers, first }: { powers: number[]; first: React.ReactNode }) {
  const [power, setPower] = useState(powers[0]);
  const [m, setM] = useState(29);
  const [picked, setPicked] = useState<number | null>(null);
  const graph = useMemo(() => buildGraph({ k: 1, n: power, m }), [power, m]);
  // Until a number is picked, follow the first of those with the longest way to go.
  const from = picked ?? graph.depth.indexOf(Math.max(...graph.depth));
  const { path, tail } = orbitOf(graph.next, from);
  const chosen = useMemo(
    () => ({
      m,
      choose(to: number) {
        setM(to);
        setPicked(null);
      },
    }),
    [m]
  );

  return (
    <div className="plate-box">
      <FluidMap k={1} n={power} m={m} start={from} onPoint={setPicked} wide={[620, 620]} narrow={[350, 350]} maxScale={1.55} />
      <div className="plate-side">
        <div className="plate-words">
          <div className="plate-line">
            <p className="formula">
              <var>x</var>
              <sup>{power}</sup> mod {m}
            </p>
            <Segmented
              label="Power"
              value={power}
              onChange={(to) => {
                setPower(to);
                setPicked(null);
              }}
              options={powers.map((v) => ({
                value: v,
                say: `x to the ${v}`,
                label: (
                  <span className="formula">
                    <var>x</var>
                    <sup>{v}</sup>
                  </span>
                ),
              }))}
            />
          </div>
          <p aria-live="polite">{capital(describeLoops(graph.loops))}.</p>
          <Steps path={path} tail={tail} />
        </div>
        <Chosen.Provider value={chosen}>
          {power === powers[0] ? first : <Plate key={power} power={power} />}
        </Chosen.Provider>
      </div>
    </div>
  );
}
