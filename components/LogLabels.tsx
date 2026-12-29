"use client";

import { useState } from "react";
import FluidMap from "./FluidMap";
import Segmented from "./Segmented";
import { applyMap } from "@/lib/powermap";

const P = 41;
const ROOT = 6;

/** The power each number is of the root: 6^v ≡ x (mod 41). */
const LOGS: Record<number, number> = {};
for (let v = 0, x = 1; v < P - 1; v++, x = applyMap({ k: ROOT, n: 1, m: P }, x)) LOGS[x] = v;

/** One drawing with two sets of labels: the numbers, or their logarithms. */
export default function LogLabels() {
  const [show, setShow] = useState<"numbers" | "logs">("numbers");
  const [from, setFrom] = useState<number>();
  const logs = show === "logs";
  return (
    <div className="turn">
      <FluidMap
        k={1}
        n={2}
        m={P}
        unitsOnly
        rename={logs ? LOGS : undefined}
        start={from}
        onPoint={setFrom}
        wide={[904, 450]}
        narrow={[300, 420]}
        maxScale={1.5}
      />
      <div className="turn-controls">
        <p className="turn-result" aria-live="polite">
          <span className="formula">
            {logs ? (
              <>
                double <var>v</var>, mod 40
              </>
            ) : (
              <>
                square <var>x</var>, mod 41
              </>
            )}
          </span>
          <span>
            {logs ? "The same drawing, each number replaced by its logarithm." : "Follow any arrow: it goes from a number to its square."}
          </span>
        </p>
        <Segmented
          label="Labels"
          value={show}
          onChange={setShow}
          options={[
            { value: "numbers", label: "Numbers" },
            { value: "logs", label: "Logarithms" },
          ]}
        />
      </div>
    </div>
  );
}
