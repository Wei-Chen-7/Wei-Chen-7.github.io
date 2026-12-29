import Specimen from "./Specimen";
import { arrows } from "@/lib/mapart";
import { buildGraph, drawGraph } from "@/lib/powermap";

const FROM = 13;
const TO = 36;
const SIZE = 260; // one drawing, in its own units: a third of a pixel each, or less

/** x to the n, mod m: the lines of the trees, the rings of the loops, and a dot for every number. */
function specimen(n: number, m: number) {
  const graph = buildGraph({ k: 1, n, m });
  const drawing = drawGraph(graph, SIZE, SIZE, { maxScale: 1.7 });
  const self = drawing.node * 0.8;
  const rings = drawing.rings.map(({ loop, x, y, r, selfAngle }) => {
    if (loop.length > 1) return ring(x, y, r);
    // A number that maps to itself is a ring with one dot on it.
    const [px, py] = drawing.points[loop[0]];
    return ring(px + self * Math.cos(selfAngle), py + self * Math.sin(selfAngle), self);
  });
  const dots = (onLoop: boolean) =>
    drawing.points.map(([x, y], v) => ((graph.depth[v] === 0) === onLoop ? `M${Math.round(x)} ${Math.round(y)}h0` : "")).join("");
  const twigs = arrows(graph, drawing).trees.replace(/\d+\.\d+/g, (v) => String(Math.round(Number(v))));
  return { m, twigs, rings: rings.join(""), leaves: dots(false), beads: dots(true) };
}

function ring(x: number, y: number, r: number): string {
  const [cx, top, d] = [x, y - r, 2 * r].map((v) => Math.round(v * 10) / 10);
  return `M${cx} ${top}a${d / 2} ${d / 2} 0 1 1 0 ${d}a${d / 2} ${d / 2} 0 1 1 0 ${-d}`;
}

/** One power, for many m, on one sheet, like specimens. They are too small for digits, so each can be chosen and seen large. */
export default function Plate({ power }: { power: number }) {
  const all = Array.from({ length: TO - FROM + 1 }, (_, i) => specimen(power, FROM + i));
  return (
    <div className="plate" role="radiogroup" aria-label={`Modulus m, from ${FROM} to ${TO}`}>
      {all.map(({ m, twigs, rings, leaves, beads }) => (
        <Specimen key={m} m={m}>
          <svg viewBox={`0 0 ${SIZE} ${SIZE}`} aria-hidden="true">
            <path className="twig" d={twigs} />
            <path className="hoop" d={rings} />
            <path className="leaf" d={leaves} />
            <path className="bead" d={beads} />
          </svg>
        </Specimen>
      ))}
    </div>
  );
}
