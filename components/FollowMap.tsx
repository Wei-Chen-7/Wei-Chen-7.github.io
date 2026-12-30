"use client";

import { useState } from "react";
import FluidMap from "./FluidMap";

type Props = Omit<React.ComponentProps<typeof FluidMap>, "onPoint" | "start"> & {
  start: number;
  /** The caption, up to the number that is being followed and from there on. */
  before: React.ReactNode;
  after: React.ReactNode;
};

/** A map with one path picked out. Point at another number, and the picture and its caption follow that one. */
export default function FollowMap({ start, before, after, ...map }: Props) {
  const [from, setFrom] = useState(start);
  return (
    <>
      <FluidMap {...map} start={from} onPoint={setFrom} />
      <figcaption className="caption">
        {before}
        {from}
        {after}
      </figcaption>
    </>
  );
}
