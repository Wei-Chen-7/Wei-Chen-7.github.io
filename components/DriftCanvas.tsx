"use client";

import { useEffect, useRef, useState } from "react";
import { Pencil } from "./Glyphs";
import Segmented from "./Segmented";
import Slider from "./Slider";
import type { Kernel } from "@/lib/drifting";
import { follow } from "@/lib/hand";
import { calm } from "@/lib/motion";
import { makeSwarm, type Rules, type Shape, type Swarm } from "@/lib/swarm";

const SHAPES: { value: Shape; label: string }[] = [
  { value: "yours", label: "Draw" },
  { value: "spiral", label: "Spiral" },
  { value: "two moons", label: "Moons" },
  { value: "checkerboard", label: "Checks" },
  { value: "monogram", label: "Initials" },
];
const KERNELS: { value: Kernel; label: string }[] = [
  { value: "Laplacian", label: "Laplacian" },
  { value: "Gaussian", label: "Gaussian" },
  { value: "Cauchy", label: "Cauchy" },
];
const NUDGE: Record<string, [number, number]> = { ArrowLeft: [-0.4, 0], ArrowRight: [0.4, 0], ArrowUp: [0, 0.4], ArrowDown: [0, -0.4] };

/** Points drifting onto a target, computed live. They learn a shape as it is drawn, and they can be picked up and dropped. */
export default function DriftCanvas({ controls = false }: { controls?: boolean }) {
  const [rules, setRules] = useState<Rules>({ shape: "yours", tau: 0.3, anneal: true, kernel: "Laplacian" });
  const [asking, setAsking] = useState({ draw: true, carry: true }); // what nobody has done yet
  const canvas = useRef<HTMLCanvasElement>(null);
  const swarm = useRef<Swarm | null>(null);
  const keys = useRef({ at: [0, 0] as [number, number], idle: undefined as ReturnType<typeof setTimeout> | undefined });
  const yours = rules.shape === "yours";
  const drawing = useRef(yours);
  drawing.current = yours;

  const did = (draw: boolean) => setAsking((a) => (draw ? { ...a, draw: false } : { ...a, carry: false }));

  /* A finger that moves up or down here scrolls the page, until its owner has begun to draw or has said that they want to. */
  const eager = useRef<ReturnType<typeof setTimeout>>(undefined);
  const expect = (ms: number) => {
    clearTimeout(eager.current);
    canvas.current?.toggleAttribute("data-eager", ms > 0);
    if (ms > 0) eager.current = setTimeout(() => expect(0), ms);
  };

  useEffect(() => {
    const el = canvas.current!;
    const made = (swarm.current = makeSwarm(el, { ...rules }, calm));
    let line = false;
    const loose = follow(el, {
      fine: true,
      holds: () => drawing.current && el.hasAttribute("data-eager"),
      down(x, y) {
        line = drawing.current;
        el.dataset.hand = "closed";
        if (line) made.line(made.place(x, y), true);
        else made.grip(made.place(x, y));
        did(line);
      },
      move: (x, y) => (line ? made.line(made.place(x, y), false) : made.carry(made.place(x, y))),
      up() {
        el.dataset.hand = "";
        if (!line) return made.drop();
        made.lift();
        expect(3000);
      },
    });
    return () => {
      loose();
      made.dispose();
      clearTimeout(eager.current);
    };
  }, []); // It is told of every change, and never made anew.

  const change = (next: Partial<Rules>) => {
    setRules((r) => ({ ...r, ...next }));
    swarm.current?.change(next);
    if (next.shape) expect(next.shape === "yours" ? 10000 : 0);
  };

  /** The arrow keys draw, or carry the points about. They let go when they rest. */
  const key = (e: React.KeyboardEvent) => {
    const by = NUDGE[e.key];
    if (!by || e.altKey || e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    const now = keys.current;
    const from = now.at;
    now.at = [0, 1].map((i) => Math.min(4, Math.max(-4, from[i] + by[i] * (e.shiftKey ? 3 : 1)))) as [number, number];
    if (yours) {
      if (!now.idle) swarm.current?.line(from, true);
      swarm.current?.line(now.at, false);
    } else swarm.current?.grip(now.at);
    did(yours);
    clearTimeout(now.idle);
    now.idle = setTimeout(() => {
      now.idle = undefined;
      if (yours) swarm.current?.lift();
      else swarm.current?.drop();
    }, 320);
  };
  const again = () => {
    if (!yours) return swarm.current?.scatter();
    swarm.current?.clear();
    keys.current.at = [0, 0];
    setAsking((a) => ({ ...a, draw: true }));
    expect(10000);
  };

  return (
    <div className="drift">
      <div className="drift-stage">
        <canvas
          ref={canvas}
          className={yours ? "drift-canvas drawing" : "drift-canvas"}
          tabIndex={0}
          role="application"
          aria-label={
            yours
              ? "A cloud of glowing points that learns whatever is drawn here. The arrow keys draw."
              : `A cloud of glowing points that spreads out until it covers the ${rules.shape} marked by small grey dots. The arrow keys pick the points up and carry them.`
          }
          onKeyDown={key}
        />
        <p className={asking[yours ? "draw" : "carry"] ? "hint" : "hint done"}>
          {yours ? (
            <>
              <Pencil /> Draw anything
            </>
          ) : (
            "Pick the points up"
          )}
        </p>
      </div>
      <div className="drift-bar">
        <Segmented label="Shape to learn" options={SHAPES} value={rules.shape} onChange={(shape) => change({ shape })} />
        <button type="button" className="chip" onClick={again}>
          {yours ? "Clear" : "Scatter"}
        </button>
      </div>
      {controls && (
        <div className="drift-panel">
          <Slider
            name="Reach of the kernel, tau"
            say={rules.tau.toFixed(2)}
            min={-3}
            max={1.1}
            step={0.05}
            value={Math.log(rules.tau)}
            onChange={(v) => change({ tau: Math.exp(v) })}
          >
            Reach <var>τ</var> = <b>{rules.tau.toFixed(2)}</b>
          </Slider>
          <label className="switch">
            <input type="checkbox" role="switch" checked={rules.anneal} onChange={(e) => change({ anneal: e.target.checked })} />
            <span>
              Start at <var>τ</var> = 3 and shrink to that value
            </span>
          </label>
          <div className="field">
            <span aria-hidden="true">Kernel</span>
            <Segmented label="Kernel" options={KERNELS} value={rules.kernel} onChange={(kernel) => change({ kernel })} />
          </div>
        </div>
      )}
    </div>
  );
}
