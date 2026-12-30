/**
 * Draws the card that LinkedIn, Slack, iMessage, WeChat and X show when the
 * site is shared, and the icon iOS uses on a home screen:
 *
 *     npm run make:og
 *
 * It writes app/opengraph-image.png, app/twitter-image.png and
 * app/apple-icon.png, which Next.js turns into the right tags. Run it again
 * after changing the words below or the look of the first screen. The fonts are
 * cuts of the site's own, made by cut-font.py.
 */
import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
// next has no "exports" map, so ESM needs the file name.
import { ImageResponse } from "next/og.js";
import { RADIUS, halo, ray } from "../lib/halo.ts";
import { buildGraph, orbitOf } from "../lib/powermap.ts";

const app = (file: string) => fileURLToPath(new URL(`../app/${file}`, import.meta.url));
const cut = (file: string) => readFile(fileURLToPath(new URL(`card-fonts/${file}`, import.meta.url)));

const NAME = "Wei Chen";
const LINE = "The math under the machine";
const START = 6; // the number whose path is lit, as on the page
const [W, H] = [1200, 630];
const R = 262; // the ring, in pixels
const INSIDE = 1 - 25 / R; // its own numbers stand this side of it, as on the page
const [INK, SOFT, EMBER, HOT] = ["#f5f5f7", "#b4b4ba", "#ff5a1f", "#ffe9df"];

/* The first screen again: squaring mod 89, its loop of ten as the ring. */
const graph = buildGraph({ k: 1, n: 2, m: 89 });
const loop = graph.loops.reduce((a, b) => (b.length > a.length ? b : a));
const ring = halo(graph, loop, { across: 134, up: 104, gap: 17 });
const { path, tail } = orbitOf(graph.next, START);
const onPath = new Set(path.slice(0, tail));

const u = R / RADIUS;
const beads = [...ring.beads.values()].map((b) => ({ ...b, px: W / 2 + b.x * u, py: H / 2 + b.y * u }));
/** Numbers fade out towards the top and the bottom edge, where the card cuts them off. */
const seen = (y: number) => Math.min(1, Math.max(0, (Math.min(y, H - y) - 14) / 90));

const line = (v: number, colour: string, width: number, opacity = 1) =>
  `<path d="${ray(ring, graph.next, v)}" stroke="${colour}" stroke-width="${width}" stroke-opacity="${opacity.toFixed(3)}"/>`;
const drawing = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="${-W / 2 / u} ${-H / 2 / u} ${W / u} ${H / u}">
  <defs>
    <filter id="wide" color-interpolation-filters="sRGB" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="34"/></filter>
    <filter id="near" color-interpolation-filters="sRGB" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="9"/></filter>
  </defs>
  <g fill="none">
    ${beads.map((b) => (b.depth && !onPath.has(b.v) ? line(b.v, INK, 1.3, [0, 0.44, 0.32, 0.22][b.depth] * seen(b.py)) : "")).join("")}
    <circle r="${RADIUS}" stroke="${EMBER}" stroke-width="22" stroke-opacity="0.5" filter="url(#wide)"/>
    <circle r="${RADIUS}" stroke="${EMBER}" stroke-width="21" filter="url(#near)"/>
    <circle r="${RADIUS}" stroke="${HOT}" stroke-width="3.6"/>
    ${path.slice(0, tail).map((v) => line(v, EMBER, 3.2)).join("")}
  </g>
  ${beads.map((b) => (b.depth ? "" : `<circle cx="${b.x}" cy="${b.y}" r="${b.v === path[tail] ? 9.5 : 6}" fill="#fff"/>`)).join("")}
</svg>`;

// Minimal element factory, so this stays a plain script (no JSX step).
type Node = { type: string; props: Record<string, unknown> };
const h = (type: string, style: object, ...children: (Node | string)[]): Node => ({
  type,
  props: { style, children: children.length === 1 ? children[0] : children },
});
const picture = (source: string, width: number, height: number): Node => ({
  type: "img",
  props: { src: "data:image/svg+xml;base64," + Buffer.from(source).toString("base64"), width, height },
});

const numbers = beads
  .filter((b) => seen(b.py) > 0.05)
  .map((b) => (b.depth ? b : { ...b, px: W / 2 + b.x * u * INSIDE, py: H / 2 + b.y * u * INSIDE }))
  .map((b) =>
    h(
      "div",
      {
        position: "absolute",
        left: b.px - 20,
        top: b.py - 10,
        width: 40,
        height: 20,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontSize: 15,
        letterSpacing: "-0.01em",
        color: onPath.has(b.v) ? "#ff7038" : `rgba(245, 245, 247, ${(b.depth ? [0, 0.86, 0.6, 0.42][b.depth] * seen(b.py) : 1).toFixed(3)})`,
      },
      String(b.v)
    )
  );

const card = h(
  "div",
  { width: "100%", height: "100%", display: "flex", background: "#000", color: INK, fontFamily: "Ring Sans", fontWeight: 500 },
  h("div", { display: "flex", position: "absolute", left: 0, top: 0 }, picture(drawing, W, H)),
  ...numbers,
  h(
    "div",
    { position: "absolute", left: 0, top: 0, width: W, height: H, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" },
    h("div", { fontSize: 87, fontFamily: "Ring Sans wide", letterSpacing: "-0.036em", lineHeight: 1 }, NAME),
    h("div", { fontSize: 29, fontWeight: 400, letterSpacing: "-0.02em", marginTop: 18, color: SOFT }, LINE)
  )
);

const fonts = [
  { name: "Ring Sans wide", weight: 400 as const, data: await cut("wide-410.ttf") },
  { name: "Ring Sans", weight: 400 as const, data: await cut("text-400.ttf") },
  { name: "Ring Sans", weight: 500 as const, data: await cut("text-500.ttf") },
];
const png = async (element: Node, width: number, height: number) =>
  Buffer.from(await new ImageResponse(element as never, { width, height, fonts }).arrayBuffer());

const share = await png(card, W, H);
await writeFile(app("opengraph-image.png"), share);
await writeFile(app("twitter-image.png"), share);

// iOS rounds the corners itself, so the black fills the square.
const icon = (await readFile(app("icon.svg"), "utf8")).replace(' rx="22"', "").replace("<svg ", '<svg width="180" height="180" ');
await writeFile(app("apple-icon.png"), await png(h("div", { display: "flex" }, picture(icon, 180, 180)), 180, 180));

console.log(`Share card ${(share.length / 1024).toFixed(0)} KB, icon written.`);
