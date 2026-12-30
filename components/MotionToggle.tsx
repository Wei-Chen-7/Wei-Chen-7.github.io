"use client";

import { calm, setCalm } from "@/lib/motion";

/** One quiet switch for everything on the site that moves by itself. The words follow html[data-motion] in CSS. */
export default function MotionToggle() {
  return (
    <button type="button" className="motion-toggle" onClick={() => setCalm(!calm())}>
      <span className="when-full">Reduce motion</span>
      <span className="when-less">Allow motion</span>
    </button>
  );
}
