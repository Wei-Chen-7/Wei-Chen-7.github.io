"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import { calm } from "@/lib/motion";

const useBeforePaint = typeof window === "undefined" ? useEffect : useLayoutEffect;
const AROUND = [2, 1, 0, -1, -2];

/**
 * A number on a wheel, with its neighbours above and below. Drag it, press a
 * neighbour (and keep pressing), use the arrow keys, or type a number.
 */
export default function Dial({
  name,
  value,
  min,
  max,
  quiet = false,
  raised = false,
  onChange,
}: {
  name: string;
  value: number;
  min: number;
  max: number;
  /** Show a 1 that ordinary notation would leave out, but softly. */
  quiet?: boolean;
  /** Set as an exponent. */
  raised?: boolean;
  onChange: (value: number) => void;
}) {
  const strip = useRef<HTMLSpanElement>(null);
  const now = useRef(value);
  now.current = value;
  const typed = useRef({ text: "", at: 0 });
  const dragging = useRef(false);

  const set = (v: number) => {
    const next = Math.min(max, Math.max(min, v));
    if (next === now.current) return;
    now.current = next;
    onChange(next);
  };
  // Timers and pointer listeners outlive a render, so they go through a ref.
  const setRef = useRef(set);
  setRef.current = set;

  const rowHeight = () => (strip.current?.offsetHeight ?? 0) / AROUND.length;

  // The new value is already in the middle: start from where the old one was and roll there.
  const before = useRef(value);
  useBeforePaint(() => {
    const by = Math.max(-2, Math.min(2, value - before.current));
    before.current = value;
    if (!by || dragging.current || !strip.current?.animate) return;
    if (calm()) return;
    strip.current.animate([{ transform: `translateY(${-by * rowHeight()}px)` }, { transform: "none" }], {
      duration: 380,
      easing: "cubic-bezier(0.2, 0.8, 0.2, 1)",
    });
  }, [value]);

  const press = (e: React.PointerEvent<HTMLSpanElement>) => {
    if (e.button !== 0) return;
    const el = e.currentTarget;
    const box = el.getBoundingClientRect();
    const row = rowHeight();
    const from = { y: e.clientY, value: now.current };
    const off = e.clientY - (box.top + box.height / 2);
    const side = off < -row / 2 ? 1 : off > row / 2 ? -1 : 0;
    // A long range turns faster than the finger, so that the far end stays in reach.
    const gear = max - min > 40 ? 3 : 1;
    let repeated = false;
    let timer = 0;

    const again = () => {
      repeated = true;
      setRef.current(now.current + side);
      timer = window.setTimeout(again, 80);
    };
    if (side) timer = window.setTimeout(again, 420);

    const move = (ev: PointerEvent) => {
      const dy = (ev.clientY - from.y) * gear;
      if (!dragging.current) {
        if (repeated || Math.abs(ev.clientY - from.y) < 4) return;
        window.clearTimeout(timer);
        dragging.current = true;
        el.setPointerCapture(ev.pointerId);
      }
      const steps = Math.round(dy / row);
      setRef.current(from.value + steps);
      // At the ends of the range the wheel gives a little and goes no further.
      const rest = dy - (now.current - from.value) * row;
      const soft = Math.abs(rest) > row / 2 ? Math.sign(rest) * Math.min(row * 0.4, Math.abs(rest) * 0.2) : rest;
      strip.current!.style.transform = `translateY(${soft}px)`;
    };
    const stop = () => {
      window.clearTimeout(timer);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", stop);
      window.removeEventListener("pointercancel", stop);
      if (dragging.current) {
        const at = strip.current!.style.transform;
        strip.current!.style.transform = "";
        strip.current!.animate?.([{ transform: at }, { transform: "none" }], { duration: 220, easing: "ease-out" });
        dragging.current = false;
      } else if (!repeated && side) setRef.current(now.current + side);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", stop);
    window.addEventListener("pointercancel", stop);
  };

  const key = (e: React.KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (/^\d$/.test(e.key)) {
      const fresh = e.timeStamp - typed.current.at > 1000;
      const text = (fresh ? "" : typed.current.text) + e.key;
      const v = Number(text) <= max ? text : e.key;
      typed.current = { text: v, at: e.timeStamp };
      if (Number(v) >= min) set(Number(v));
      e.preventDefault();
      return;
    }
    const step: Record<string, number> = {
      ArrowUp: value + 1,
      ArrowRight: value + 1,
      ArrowDown: value - 1,
      ArrowLeft: value - 1,
      PageUp: value + 10,
      PageDown: value - 10,
      Home: min,
      End: max,
    };
    if (e.key in step) {
      e.preventDefault();
      set(step[e.key]);
    }
  };

  return (
    <span
      className={`dial${quiet ? " quiet" : ""}${raised ? " raised" : ""}`}
      role="spinbutton"
      tabIndex={0}
      aria-label={name}
      aria-valuenow={value}
      aria-valuemin={min}
      aria-valuemax={max}
      onKeyDown={key}
      onPointerDown={press}
    >
      <span className="dial-window" aria-hidden="true">
        <span className="dial-strip" ref={strip}>
          {AROUND.map((d) => (
            <span key={d} className={d === 0 ? "here" : undefined}>
              {value + d >= min && value + d <= max ? value + d : ""}
            </span>
          ))}
        </span>
      </span>
    </span>
  );
}
