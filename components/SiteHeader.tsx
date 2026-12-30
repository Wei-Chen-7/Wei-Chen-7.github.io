"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import Logo from "./Logo";
import ThemeToggle from "./ThemeToggle";
import { nav } from "@/lib/content";

/** A bar of glass that stays at the top and takes its colours from whatever is under it. */
export default function SiteHeader() {
  const bar = useRef<HTMLElement>(null);
  const path = usePathname();

  useEffect(() => {
    const el = bar.current;
    if (!el) return;
    const stages = [...document.querySelectorAll(".stage, .work.live")];
    const middle = el.offsetHeight / 2;
    let frame = 0;
    const look = () => {
      frame = 0;
      const dark = stages.some((s) => {
        const box = s.getBoundingClientRect();
        return box.top <= middle && box.bottom > middle && box.width > window.innerWidth * 0.8;
      });
      el.classList.toggle("over-page", !dark);
      el.classList.toggle("at-top", window.scrollY < 8);
    };
    const ask = () => {
      if (!frame) frame = requestAnimationFrame(look);
    };
    look();
    window.addEventListener("scroll", ask, { passive: true });
    window.addEventListener("resize", ask);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", ask);
      window.removeEventListener("resize", ask);
    };
  }, [path]);

  return (
    <header className="bar at-top" ref={bar}>
      <div className="wrap">
        <Link href="/" className="brand" aria-label="Wei Chen, home">
          <Logo size={28} title="" />
          <span>Wei Chen</span>
        </Link>
        <nav aria-label="Main">
          {nav.map((item) => (
            <Link key={item.href} href={item.href}>
              {item.label}
            </Link>
          ))}
        </nav>
        <ThemeToggle />
      </div>
    </header>
  );
}
