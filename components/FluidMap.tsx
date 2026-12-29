"use client";

import MapPicture from "./MapPicture";
import { useWidth } from "./useWidth";

type Props = Omit<React.ComponentProps<typeof MapPicture>, "width" | "height" | "unit" | "step"> & {
  /** The drawing area on a wide screen and on a phone. In between it is in between, so the numbers are readable everywhere. */
  wide: [number, number];
  narrow: [number, number];
};

const SMALL = 440; // up to this width the branches are short, to leave more room for the digits

/** A map picture that is laid out afresh for the space it gets. */
export default function FluidMap({ wide, narrow, ...picture }: Props) {
  const [ref, space] = useWidth<HTMLDivElement>(wide[0]);
  const part = Math.min(1, Math.max(0, (space - narrow[0]) / (wide[0] - narrow[0])));
  const near = Math.round(part * 24) / 24; // a few layouts, not one for every pixel
  const [width, height] = [0, 1].map((i) => Math.round(narrow[i] + (wide[i] - narrow[i]) * near));
  return (
    <div ref={ref}>
      <MapPicture {...picture} width={width} height={height} unit={space / width} step={space > SMALL ? undefined : 32} />
    </div>
  );
}
