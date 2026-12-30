import { To } from "./Glyphs";

const LIMIT = 18;

/** The numbers a path visits: ember on the way in, plain around the loop, and the one it comes back to. */
export default function Steps({
  path,
  tail,
  listRef,
}: {
  path: number[];
  tail: number;
  listRef?: React.RefObject<HTMLOListElement | null>;
}) {
  const shown = path.length > LIMIT ? path.slice(0, LIMIT - 1) : path;
  return (
    <ol className="steps" ref={listRef} aria-label="Path from the starting number">
      {shown.map((v, i) => (
        <li key={i} className={i < tail ? "tail" : "loop"}>
          {i > 0 && <To />}
          <span>{v}</span>
        </li>
      ))}
      <li className="back">
        <To />
        {path.length > shown.length ? (
          <span>{path.length - shown.length} more</span>
        ) : (
          <span>{path[tail]}</span>
        )}
      </li>
    </ol>
  );
}
