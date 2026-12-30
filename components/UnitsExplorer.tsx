"use client";

import { useState } from "react";
import FluidMap from "./FluidMap";
import Segmented from "./Segmented";
import Slider from "./Slider";
import { capital, describeLoops, keepUnits } from "./MapPicture";
import { buildGraph, split } from "@/lib/powermap";

const PRIMES = [5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47, 53, 59, 61, 67, 71, 73, 79, 83, 89, 97];
const POWERS = [2, 3, 5];
const DEPTH = ["flat", "one step", "two steps", "three steps", "four steps", "five steps"];

/** Turn the prime, and see how the split of p − 1 decides loops and trees. */
export function TurnPrime() {
  const [i, setI] = useState(PRIMES.indexOf(89));
  const [n, setN] = useState(2);
  const [from, setFrom] = useState<number>();
  const p = PRIMES[i];
  const { trees, loops } = split(p - 1, n);
  const graph = keepUnits(buildGraph({ k: 1, n, m: p }), p);
  const depth = Math.max(...graph.depth);

  return (
    <div className="turn">
      <FluidMap
        k={1}
        n={n}
        m={p}
        unitsOnly
        start={from && from < p ? from : undefined}
        onPoint={setFrom}
        wide={[904, 500]}
        narrow={[300, 420]}
        maxScale={1.4}
      />
      <div className="turn-controls">
        <p className="turn-result" aria-live="polite">
          <span className="formula">
            {p - 1} = <span className="is-tree">{trees}</span> × <b>{loops}</b>
          </span>
          <span>
            {loops === 1 ? "One number on a loop" : `${loops} numbers on loops`} (
            {describeLoops(graph.loops)}),{" "}
            {depth === 0 ? "no trees" : `each with a tree of ${trees - 1}, ${DEPTH[depth]} deep`}.
          </span>
        </p>
        <div className="turn-inputs">
          <Slider name="Prime p" say={String(p)} min={0} max={PRIMES.length - 1} value={i} onChange={setI}>
            Prime <var>p</var> = <b>{p}</b>
          </Slider>
          <Segmented
            label="Power"
            value={n}
            onChange={setN}
            options={POWERS.map((v) => ({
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
      </div>
    </div>
  );
}

/** Turn the multiplier, modulo a prime: the loops regroup and the trees stay as they are. */
export function TurnMultiplier({ n = 5, m = 41, small }: { n?: number; m?: number; /** For a tile of half the page's width. */ small?: boolean }) {
  const [k, setK] = useState(small ? 3 : 1);
  const [from, setFrom] = useState<number>();
  const graph = keepUnits(buildGraph({ k, n, m }), m);
  const { trees, loops } = split(m - 1, n);

  return (
    <div className="turn">
      <FluidMap
        k={k}
        n={n}
        m={m}
        unitsOnly
        inRows
        start={from}
        onPoint={setFrom}
        wide={small ? [668, 430] : [904, 430]}
        narrow={[300, 340]}
        maxScale={1.3}
      />
      <div className="turn-controls">
        <p className="turn-result" aria-live="polite">
          <span className="formula">
            {k === 1 ? "" : <b>{k}</b>}
            <var>x</var>
            <sup>{n}</sup> mod {m}
          </span>
          <span>
            {capital(describeLoops(graph.loops))}. Still {loops} numbers on loops, each with a tree of {trees - 1}.
          </span>
        </p>
        <div className="turn-inputs">
          <Slider name="Multiplier k" min={1} max={m - 1} value={k} onChange={setK}>
            Multiplier <var>k</var> = <b>{k}</b>
          </Slider>
        </div>
      </div>
    </div>
  );
}
