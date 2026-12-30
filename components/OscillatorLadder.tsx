"use client";

import { useEffect, useRef } from "react";
import { follow } from "@/lib/hand";
import { calm } from "@/lib/motion";
import { rung } from "@/lib/pictures";
import { watch } from "@/lib/sight";

const RUNGS = 7;
const [WIDTH, HEIGHT] = [720, 400];
const FLOOR = 392; // where the energy is zero
const STEP = 54; // ħω, in the units of the drawing
const SPREAD = 62; // one unit of length
const LIFT = 34; // how high a wave of size one stands
const PACE = 5; // from one point of a wave to the next
const FAR = 3.2; // how far the wave can be pulled
const SWING = 2600; // there and back, ms
const FADE = 4200; // in which its swing shrinks to a third, ms

const tenth = (v: number) => Math.round(v * 10) / 10;
const y = (energy: number, wave = 0) => tenth(FLOOR - energy * STEP - wave * LIFT);

/** The potential, q² / 2. A parabola is one quadratic curve, so three points say all of it. */
function well(): string {
  const energy = (FLOOR + 10) / STEP; // up to the top edge and a little over
  const wall = tenth(Math.sqrt(2 * energy) * SPREAD);
  return `M${WIDTH / 2 - wall} ${y(energy)}q${wall} ${tenth(2 * energy * STEP)} ${2 * wall} 0`;
}

/** State n, standing at the height of its energy. It ends a little past where a classical ball turns round. */
function wave(n: number): string {
  const reach = Math.round(((Math.sqrt(2 * n + 1) + 1.5) * SPREAD) / PACE);
  const heights = Array.from({ length: 2 * reach + 1 }, (_, i) => y(n + 0.5, rung(n, ((i - reach) * PACE) / SPREAD)));
  const steps = heights.slice(1).map((h, i) => `${PACE} ${tenth(h - heights[i])}`);
  return `M${WIDTH / 2 - reach * PACE} ${heights[0]}l${steps.join(" ")}`;
}

/** The lowest state, moved aside: it keeps its shape, and ripples as fast as it moves. Around its own middle. */
function packet(speed = 0): string {
  const points = Array.from({ length: 63 }, (_, i) => (i - 31) / 12);
  return points.map((u) => `${tenth(u * SPREAD)} ${tenth(-LIFT * rung(0, u) * Math.cos(speed * u))}`).join("L");
}
const HUMP = `M${packet()}`;

/** The states of a harmonic oscillator, and a wave that can be pulled aside: it swings, as a mix of them all. */
export default function OscillatorLadder() {
  const stage = useRef<HTMLDivElement>(null);
  const moving = useRef<SVGGElement>(null);
  const pull = useRef((_: number | null) => {});

  useEffect(() => {
    const el = stage.current!;
    const group = moving.current!;
    const [hump, line] = [...group.querySelectorAll("path")];
    const shares = [...el.querySelectorAll<SVGPathElement>(".share")];
    let swing = 0; // how far it goes
    let phase = 0;
    let held = false;
    let seen = false;
    let frame = 0;
    let last = 0;

    const draw = () => {
      const [place, speed, quanta] = [swing * Math.cos(phase), -swing * Math.sin(phase), swing ** 2 / 2];
      group.setAttribute("transform", `translate(${tenth(WIDTH / 2 + place * SPREAD)} ${y(quanta + 0.5)})`);
      line.setAttribute("d", `M${packet(speed)}`);
      hump.style.fillOpacity = String(quanta < 0.001 ? 0 : 1); // at rest it is the lowest state itself
      // Poisson's law gives the chance of each state in the mix. Its size there is the root of that.
      let chance = Math.exp(-quanta);
      shares.forEach((path, n) => {
        path.style.opacity = Math.sqrt(chance).toFixed(3);
        chance *= quanta / (n + 1);
      });
    };
    const tick = (now: number) => {
      const ms = Math.min(50, now - last);
      last = now;
      phase += (2 * Math.PI * ms) / SWING;
      swing *= Math.exp(-ms / FADE);
      if (swing < 0.03) swing = 0;
      draw();
      frame = swing && seen && !held ? requestAnimationFrame(tick) : 0;
    };
    const go = () => {
      if (frame || !swing || !seen || held) return;
      last = performance.now();
      frame = requestAnimationFrame(tick);
    };
    /** To this place, or let go. */
    pull.current = (to) => {
      if (to === null) {
        held = false;
        if (calm()) swing = 0;
        draw();
        return go();
      }
      held = true;
      const place = Math.min(FAR, Math.max(-FAR, to));
      [swing, phase] = [Math.abs(place), place < 0 ? Math.PI : 0];
      draw();
    };

    const scale = () => el.clientWidth / WIDTH;
    const across = (px: number) => (px / scale() - WIDTH / 2) / SPREAD;
    const onWave = (px: number, py: number) =>
      Math.abs(across(px) - swing * Math.cos(phase)) < 1.3 && Math.abs(py / scale() - y(swing ** 2 / 2 + 0.5) + 14) < 46;
    const loose = follow(el, {
      holds: onWave,
      hover: (at) => (el.dataset.hand = at && onWave(...at) ? "open" : ""),
      down(px) {
        el.dataset.hand = "closed";
        pull.current(across(px));
      },
      move: (px) => pull.current(across(px)),
      up() {
        el.dataset.hand = "";
        pull.current(null);
      },
    });
    let first = true;
    const unwatch = watch(
      el,
      (now) => {
        seen = now;
        if (seen && first && !calm()) [first, swing] = [false, 2.3]; // somebody has just let go of it
        go();
      },
      "-12% 0px"
    );
    return () => {
      loose();
      unwatch();
      cancelAnimationFrame(frame);
    };
  }, []);

  /** The arrow keys pull it, and let go when they rest. */
  const keys = useRef({ at: 0, idle: undefined as ReturnType<typeof setTimeout> | undefined });
  const key = (e: React.KeyboardEvent) => {
    const by = { ArrowLeft: -0.4, ArrowRight: 0.4 }[e.key];
    if (!by) return;
    e.preventDefault();
    keys.current.at = Math.min(FAR, Math.max(-FAR, keys.current.at + by));
    pull.current(keys.current.at);
    clearTimeout(keys.current.idle);
    keys.current.idle = setTimeout(() => {
      keys.current.at = 0;
      pull.current(null);
    }, 420);
  };

  return (
    <div
      ref={stage}
      className="ladder"
      tabIndex={0}
      role="application"
      aria-label={`The first ${RUNGS} states of a quantum harmonic oscillator, evenly spaced in energy. Each has one more crest than the one below it. The left and right arrow keys pull a wave aside, and it swings.`}
      onKeyDown={key}
    >
      <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} aria-hidden="true">
        <path className="well" d={well()} />
        {Array.from({ length: RUNGS }, (_, n) => (
          <g key={n}>
            <path className="wave" d={wave(n)} />
            <path className="wave share" d={wave(n)} style={{ opacity: n ? 0 : 1 }} />
          </g>
        ))}
        <g className="packet" ref={moving} transform={`translate(${WIDTH / 2} ${y(0.5)})`}>
          <path d={HUMP} style={{ fillOpacity: 0 }} />
          <path d={HUMP} />
        </g>
      </svg>
    </div>
  );
}
