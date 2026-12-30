# wei-chen-7.github.io

Wei Chen's personal site: a home page, a page for each of three projects, and an interactive essay about the map in the
hero, x ↦ k·xⁿ mod m.

It is a static Next.js 15 site in TypeScript with one plain stylesheet, no UI library and no chart library. Every graph,
chart and simulation is drawn by the code in this repository, and the simulations are computed in the visitor's browser
while they look: there are no videos on the site.

## Run it

```bash
npm install
npm run dev          # http://localhost:3000
npm run typecheck
npm run check:math   # the mathematics of every figure against independent computations (Node 22.18 or newer)
npm run make:og      # redraw the share card and the iOS icon (Node 22.18 or newer)
```

`npm run build` with `GITHUB_PAGES=true` writes the static site to `out/`. Pushing to `claude/admiring-darwin-1p4wm6`
runs `.github/workflows/deploy.yml`, which does the same and publishes it.

## Change something

| To change | Edit |
|---|---|
| Contact details, status line, papers, smaller projects, education, experience, simulation captions | `lib/content.ts` |
| The home page's opening and the three featured projects | `app/page.tsx` |
| A project page | `app/work/<name>/page.tsx` |
| The essay | `app/writing/every-start-ends-in-a-loop/page.tsx` |
| Colours, type and layout | `app/globals.css` |
| The maps in the explorer's shortcut buttons | `components/MapExplorer.tsx` |

To add a CV, put the PDF in `public/` and set `identity.cv` in `lib/content.ts` to its path, for example `"/cv.pdf"`. A
link then appears at the bottom of every page.

A new page needs an entry in `routes` (`lib/content.ts`), which also puts it in the sitemap, and
`export const metadata = pageMeta({ … })` from `lib/meta.ts`.

## How it is put together

- `lib/powermap.ts` computes a map's loops and trees and lays them out. `lib/mapart.ts` turns a layout into SVG paths for
  the explorer and all other pictures of a map (`components/MapPicture.tsx`), which print every number and size the
  digits by how large the picture comes out on the screen.
- `lib/halo.ts` places the numbers of the first screen, one loop as a circle with its trees growing outwards. The page
  (`components/LoopHero.tsx`) and the share card (`scripts/make-og-image.mts`) both use it.
- `lib/sims/` holds the nine simulations, each a port of one of the project repositories: `vortex.ts`, `kicked.ts`,
  `turing.ts`, `pendulum.ts` and `raytracer.ts` run on the graphics card (WebGL 2, through `gl.ts`), the rest draw on a
  canvas.
  `components/Lab.tsx` is the stage they share, with the picker, the sliders and the readings; `list.ts` says which
  controls each of them has. An engine only runs while it is in view and something moves.
- `public/sim/` holds a picture of each, taken from the running simulation. It stands in until the simulation has
  started, and for good where there are no scripts or no graphics card.
- `lib/hand.ts` turns mouse, pen and finger into "take hold, move, let go" for every picture that can be touched, and
  leaves swipes up and down to the page. `lib/sight.ts` tells when a picture is in view, `lib/motion.ts` whether the
  visitor wants less motion.
- `lib/drifting.ts` is the drifting field from the notebook, and `lib/swarm.ts` moves the points of the figure by it,
  close behind the pen of whoever is drawing.
- `lib/fit.ts` is the least-squares fit of ZULF-Lab. The first figure runs it again at every move of the first guess.
- `lib/fillings.ts` holds the 169 grids of the second paper, written as a walk in which every step swaps two numbers.
  `lib/pictures.ts` is the mathematics behind the small pictures under "Also built".
- `lib/figure-data.json` holds the numbers behind the charts, and `lib/sims/ising-net.json` the weights of the small
  network that tells order from disorder. Python scripts write both from the project repositories (see below), so nothing
  in them is typed by hand.
- `app/fonts/ring-sans.woff2` is the typeface, cut out of a much larger file by `scripts/cut-font.py`. The three small
  files in `scripts/card-fonts/` are for the share card.

`npm run check:math` holds all of this against something else: the ports against the Python they come from (on saved
inputs in `scripts/fixtures/`), the formulas against slow direct computations, and the simulations against what theory says
about them.

To make the numbers again, clone the project repositories into one folder and run

```bash
pip install numpy scipy matplotlib
python scripts/figure-data.py <folder of clones>   # the charts and the fixtures, about two minutes
python scripts/ising-net.py <folder of clones>     # the network, under a minute
```

## Design

- Black, white and grey carry the whole site. There is one colour, ember (`#ff5a1f` on black, `#f04a10` on white), and it
  marks what to look at: the path being followed, the result in a chart, the value under your finger. Nothing is orange for
  decoration.
- Whatever glows sits on black in both themes (`.stage`). The rest follows the visitor's light or dark setting, and grey
  tiles (`.tile`) hold the figures.
- One typeface sets every word: Zalando Sans, reduced to the letters used here and called Ring Sans, because its licence
  (`app/fonts/OFL.txt`) keeps the original name for the original. Text has its normal width and weight. Whatever is large
  is set wide and light instead of bold, and the size does the rest. STIX Two Text sets the mathematics and nothing else.
- Every map prints its numbers. A disc is a number on a loop. Plain digits are numbers on their way into one, fainter the
  farther out they are. Pointing at a number shows where it goes. Only the small drawings under "Papers" have no digits:
  they are there to be picked, and the one that is picked is drawn large beside them.
- Pictures answer to the visitor instead of playing to them. There are no start and pause buttons: a figure moves because
  somebody has moved it, or because that is what the thing it shows does, and it comes to rest by itself where it can.
- Movement shows something: the light goes round the ring because the numbers do. "Reduce motion" at the foot of every
  page, or the same setting of the visitor's system, stops whatever moves by itself, and the page is complete without it.
- Every control works from the keyboard, and every line chart on a project page has its numbers in a table underneath.

`design/` and `BUILD_PROMPT.md` describe an earlier look of the site. They are kept for the record
and nothing here reads them.
