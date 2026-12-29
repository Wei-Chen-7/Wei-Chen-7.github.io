"use client";

import { createContext, useContext } from "react";

/** Which of the small drawings is shown large. */
export const Chosen = createContext<{ m: number; choose: (m: number) => void }>({ m: 0, choose: () => {} });

/** A small drawing that can be chosen. The arrow keys go to the ones around it. */
export default function Specimen({ m, children }: { m: number; children: React.ReactNode }) {
  const { m: chosen, choose } = useContext(Chosen);
  const roam = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    const all = [...e.currentTarget.parentElement!.children] as HTMLElement[];
    const here = all.indexOf(e.currentTarget);
    const row = all.filter((b) => b.offsetTop === all[0].offsetTop).length;
    const step = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: row, ArrowUp: -row, Home: -here, End: all.length - 1 - here }[e.key];
    if (step === undefined) return;
    e.preventDefault();
    const next = all[here + step];
    next?.focus();
    next?.click();
  };
  return (
    <button
      type="button"
      role="radio"
      aria-checked={m === chosen}
      aria-label={`m = ${m}`}
      tabIndex={m === chosen ? 0 : -1}
      onClick={() => choose(m)}
      onKeyDown={roam}
    >
      {children}
      <span>{m}</span>
    </button>
  );
}
