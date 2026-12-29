/* Arrows drawn as paths, because the web fonts do not carry them and every
 * system falls back to a different one. They scale with the text around them. */

type Props = { className?: string };

/** ↦ */
export function MapsTo({ className = "" }: Props) {
  return (
    <svg className={`glyph ${className}`.trim()} viewBox="0 0 26 16" role="img" aria-label="maps to">
      <path d="M2 3.5v9M2 8h21M17.5 2.8 23.2 8l-5.7 5.2" />
    </svg>
  );
}

/** → between numbers in a sequence. */
export function To({ className = "" }: Props) {
  return (
    <svg className={`glyph ${className}`.trim()} viewBox="0 0 22 16" role="img" aria-label="to">
      <path d="M1.5 8h18M14 2.8 19.7 8 14 13.2" />
    </svg>
  );
}

/** A pencil before the words that ask for a drawing. */
export function Pencil() {
  return (
    <svg className="glyph" viewBox="0 0 16 16" aria-hidden="true">
      <path d="m2.2 13.8.9-3.6 8-8a1.6 1.6 0 0 1 2.3 0l.4.4a1.6 1.6 0 0 1 0 2.3l-8 8zM9.7 3.7l2.6 2.6" />
    </svg>
  );
}

/** Decorative arrow after a link: right for this site, up and out for others. */
export function LinkArrow({ out = false }: { out?: boolean }) {
  return (
    <svg className="glyph link-arrow" viewBox="0 0 16 16" aria-hidden="true">
      <path d={out ? "M4 12 12 4M5.5 4H12v6.5" : "M2.5 8h11M8.8 3.2 13.6 8l-4.8 4.8"} />
    </svg>
  );
}
