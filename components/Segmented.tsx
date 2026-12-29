"use client";

import { useEffect, useRef, useState } from "react";

type Option<T> = { value: T; label: React.ReactNode; /** What a screen reader says when the label is a formula. */ say?: string };

/** A row of choices with one thumb that slides to the chosen one. None of them may be, too. */
export default function Segmented<T extends string | number>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: Option<T>[];
  value: T;
  onChange: (value: T) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [thumb, setThumb] = useState<React.CSSProperties | null>(null);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const place = () => {
      const on = el.querySelector<HTMLElement>('[aria-pressed="true"]');
      setThumb(
        on && {
          transform: `translate(${on.offsetLeft}px, ${on.offsetTop}px)`,
          width: on.offsetWidth,
          height: on.offsetHeight,
        }
      );
    };
    place();
    const watch = new ResizeObserver(place);
    watch.observe(el);
    return () => watch.disconnect();
  }, [value]);

  return (
    <div className={thumb ? "segmented has-thumb" : "segmented"} role="group" aria-label={label} ref={box}>
      {thumb && <span className="thumb" style={thumb} aria-hidden="true" />}
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={o.value === value}
          aria-label={o.say}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
