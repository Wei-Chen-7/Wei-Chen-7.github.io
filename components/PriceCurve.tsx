"use client";

import { useEffect, useState } from "react";
import Slider from "./Slider";
import { useWidth } from "./useWidth";
import { follow } from "@/lib/hand";
import { OPTION, callPrice } from "@/lib/pictures";

const [LOW, HIGH] = [60, 140]; // spot prices on the axis
const TOP = 47; // the highest price that fits
const SPOTS = Array.from({ length: 81 }, (_, i) => LOW + ((HIGH - LOW) * i) / 80);
const KEYS: Record<string, number> = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -10, PageUp: 10, Home: -HIGH, End: HIGH };

const inside = (spot: number) => Math.min(HIGH, Math.max(LOW, Math.round(spot)));

/** Greeks Lab in one tile: the price of a call against spot, as its time runs out. */
export default function PriceCurve() {
  const [days, setDays] = useState(365);
  const [spot, setSpot] = useState(OPTION.strike);
  const [ref, width] = useWidth<HTMLDivElement>(400);
  const height = Math.round(Math.min(250, Math.max(190, width * 0.58)));
  const base = height - 26;
  const x = (s: number) => ((s - LOW) / (HIGH - LOW)) * width;
  const y = (p: number) => base - (p / TOP) * (base - 6);
  const curve = (left: number) => SPOTS.map((s) => `${x(s).toFixed(1)} ${y(callPrice(s, left)).toFixed(1)}`).join("L");
  const price = callPrice(spot, days / 365);

  useEffect(() => {
    const el = ref.current!;
    const point = (px: number) => setSpot(inside(LOW + (px / el.clientWidth) * (HIGH - LOW)));
    return follow(el, { down: point, move: point, up() {}, hover: (at) => at && point(at[0]) });
  }, [ref]);

  return (
    <div className="price">
      <p className="price-now">
        <strong>{price.toFixed(2)}</strong>
        <span>The price of a call, with the stock at {spot}</span>
      </p>
      <div ref={ref} className="chart">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          width={width}
          height={height}
          tabIndex={0}
          role="slider"
          aria-label={`Price of the stock. The curve is the price of a call with strike ${OPTION.strike}`}
          aria-valuemin={LOW}
          aria-valuemax={HIGH}
          aria-valuenow={spot}
          aria-valuetext={`${spot}. With ${days} days left the call is worth ${price.toFixed(2)}`}
          onKeyDown={(e) => {
            if (!(e.key in KEYS)) return;
            e.preventDefault();
            setSpot(inside(spot + KEYS[e.key]));
          }}
        >
          <path className="hinge" d={`M${curve(0)}`} />
          <path className="trace hot" d={`M${curve(days / 365)}`} />
          <line className="axis" x1={0} x2={width} y1={base} y2={base} />
          {[60, 80, 100, 120, 140].map((s) => (
            <text key={s} className="tick" x={x(s)} y={height - 4} textAnchor={s === LOW ? "start" : s === HIGH ? "end" : "middle"}>
              {s}
            </text>
          ))}
          <line className="cross" x1={x(spot)} x2={x(spot)} y1={y(price)} y2={base} />
          <text className="soft rim" x={width} y={y(4.5)} textAnchor="end">
            on its last day
          </text>
          <circle className="dot hot" cx={x(spot)} cy={y(price)} r={6} />
        </svg>
      </div>
      <Slider name="Days until it expires" say={`${days} days`} value={days} min={0} max={365} onChange={setDays}>
        Days left: <b>{days}</b>
      </Slider>
    </div>
  );
}
