// Renders the link-preview card (1200×630) that LinkedIn, Slack, iMessage,
// WeChat and X show when the site is shared:
//
//   node scripts/make-og-image.mjs
//
// It writes app/opengraph-image.png and app/twitter-image.png, which Next.js
// turns into the og:image / twitter:image tags. Re-run it after changing the
// headline or the footer text below. Fonts are fetched from Google Fonts (the
// same OFL families the site uses), so it needs a network connection; the
// build itself does not.

import { writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
// next has no "exports" map, so ESM needs the file name.
import { ImageResponse } from "next/og.js";

const OUT = ["../app/opengraph-image.png", "../app/twitter-image.png"].map(
  (p) => fileURLToPath(new URL(p, import.meta.url))
);

const RED = "#c81c31";
const INK = "#231f20";
const MUTED = "#6e6a6b";

const HEADLINE = ["Wei Chen,", "the math under", "the machine"];
const EYEBROW = "Physics · Math · ML · Quantum";
const FOOT = "Wabash College → Columbia CS";
const SITE = "wei-chen-7.github.io";

const LOGO =
  "data:image/svg+xml;base64," +
  Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" fill="none"><g stroke="${RED}" stroke-width="6.6" stroke-linecap="round" stroke-linejoin="round"><path d="M 88.1 28 A 44 44 0 1 0 88.1 72"/><path d="M 13 35 C 22 35, 22 71, 31 71 C 40.5 71, 40.5 27, 50 27 C 59.5 27, 59.5 71, 69 71 C 78 71, 78 35, 87 35"/></g></svg>`
  ).toString("base64");

/** TTF for just the glyphs we draw, from the Google Fonts CSS API. */
async function googleFont(family, weight, text) {
  const q = family.replace(/ /g, "+") + (weight ? `:wght@${weight}` : "");
  const css = await fetch(
    `https://fonts.googleapis.com/css2?family=${q}&text=${encodeURIComponent(text)}`
  ).then((r) => r.text());
  const src = css.match(/src: url\((.+?)\) format\('(?:opentype|truetype)'\)/);
  if (!src) throw new Error(`No TrueType source for ${family}`);
  return fetch(src[1]).then((r) => r.arrayBuffer());
}

// Minimal element factory, so this stays a plain .mjs file (no JSX step).
const h = (type, style, ...children) => ({
  type,
  props: { style, children: children.length === 1 ? children[0] : children },
});
const mono = (text, color, size = 22) =>
  h(
    "div",
    {
      fontFamily: "JetBrains Mono",
      fontSize: size,
      letterSpacing: "0.18em",
      textTransform: "uppercase",
      color,
    },
    text
  );

const card = h(
  "div",
  {
    width: "100%",
    height: "100%",
    display: "flex",
    flexDirection: "column",
    justifyContent: "space-between",
    background: "#ffffff",
    padding: "64px 80px 60px",
  },
  h(
    "div",
    { display: "flex", alignItems: "center", justifyContent: "space-between" },
    mono(`/ ${EYEBROW}`, RED),
    { type: "img", props: { src: LOGO, width: 64, height: 64 } }
  ),
  h(
    "div",
    {
      display: "flex",
      flexDirection: "column",
      fontFamily: "Alfa Slab One",
      fontSize: 108,
      lineHeight: 0.98,
      color: RED,
    },
    ...HEADLINE.map((line, i) =>
      h("div", { display: "flex" }, i === HEADLINE.length - 1 ? `${line}.` : line)
    )
  ),
  h(
    "div",
    {
      display: "flex",
      justifyContent: "space-between",
      alignItems: "center",
      borderTop: `5px solid ${INK}`,
      paddingTop: 22,
    },
    mono(FOOT, INK),
    mono(SITE, MUTED)
  )
);

const allText = [...HEADLINE, ".", EYEBROW, FOOT, SITE, "/ "].join("");
const fonts = [
  { name: "Alfa Slab One", data: await googleFont("Alfa Slab One", null, allText), weight: 400 },
  {
    name: "JetBrains Mono",
    data: await googleFont("JetBrains Mono", 500, allText.toUpperCase() + allText),
    weight: 500,
  },
];

const png = Buffer.from(
  await new ImageResponse(card, { width: 1200, height: 630, fonts }).arrayBuffer()
);
for (const file of OUT) await writeFile(file, png);
console.log(`Wrote ${OUT.length} files, ${(png.length / 1024).toFixed(0)} KB each.`);
