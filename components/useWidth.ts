"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Width of an element in CSS pixels, so chart text keeps its size on every
 * screen. The page is built with the fallback and corrected on load.
 */
export function useWidth<T extends HTMLElement>(fallback: number) {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(fallback);
  useEffect(
    () =>
      follow(ref.current, (w) => {
        if (w > 0) setWidth(w);
      }),
    []
  );
  return [ref, width] as const;
}

/** The same for an element whose height is set by the window. */
export function useSize<T extends HTMLElement>(width: number, height: number) {
  const ref = useRef<T>(null);
  const [size, setSize] = useState({ width, height });
  useEffect(
    () =>
      follow(ref.current, (w, h) => {
        if (w > 0) setSize((old) => (old.width === w && old.height === h ? old : { width: w, height: h }));
      }),
    []
  );
  return [ref, size] as const;
}

function follow(el: HTMLElement | null, tell: (width: number, height: number) => void) {
  if (!el) return;
  const watch = new ResizeObserver(([{ contentRect: r }]) => tell(Math.round(r.width), Math.round(r.height)));
  watch.observe(el);
  return () => watch.disconnect();
}
