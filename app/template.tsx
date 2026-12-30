"use client";

import { useEffect } from "react";

let arrived = false;

/** Lets a page fade in when you come from another one. The first page of a visit is simply there. */
export default function Template({ children }: { children: React.ReactNode }) {
  const className = arrived ? "arriving" : undefined;
  useEffect(() => {
    arrived = true;
  }, []);
  return <div className={className}>{children}</div>;
}
