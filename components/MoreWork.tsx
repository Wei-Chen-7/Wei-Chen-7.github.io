import Link from "next/link";
import { LinkArrow } from "./Glyphs";
import { works } from "@/lib/content";

/** The way on from the end of a page. */
export default function MoreWork({ from }: { from?: string }) {
  return (
    <nav className="wrap next-work" aria-label="More work">
      {works
        .filter((w) => w.href !== from)
        .map((w) => (
          <Link key={w.href} href={w.href} className="tile">
            <strong>{w.label}</strong>
            <span>{w.line}</span>
            <LinkArrow />
          </Link>
        ))}
    </nav>
  );
}
