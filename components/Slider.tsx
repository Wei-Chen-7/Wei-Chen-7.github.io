"use client";

/** A range input whose track fills up to the thumb. */
export default function Slider({
  children,
  name,
  say,
  value,
  min,
  max,
  step = 1,
  mark,
  onChange,
}: {
  /** The visible label, with the value in it. */
  children: React.ReactNode;
  name: string;
  /** The value in words, when the number on the track is not the one shown. */
  say?: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  /** A value at which something happens: it gets a mark on the track. */
  mark?: number;
  onChange: (value: number) => void;
}) {
  const along = (v: number) => Math.round(((v - min) / (max - min)) * 1000) / 1000;
  return (
    <label className="slider">
      <span>{children}</span>
      <span className="track">
        {mark !== undefined && <i className="mark" style={{ "--at": along(mark) } as React.CSSProperties} />}
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          aria-label={name}
          aria-valuetext={say}
          style={{ "--filled": along(value) } as React.CSSProperties}
          onChange={(e) => onChange(Number(e.target.value))}
        />
      </span>
    </label>
  );
}
