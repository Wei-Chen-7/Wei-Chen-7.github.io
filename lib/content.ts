/**
 * Every fact on the site lives here or in the page that explains it.
 *
 * Sources: Wei's own CVs and applications, and the public repositories at
 * github.com/Wei-Chen-7. Edit this file to update the home page; the
 * components only read from it.
 */

import type { SimId } from "./sims/list";

export type Link = { label: string; href: string };

export const identity = {
  name: "Wei Chen",
  // Where the site actually lives. Swap both lines if a custom domain is added.
  domain: "wei-chen-7.github.io",
  siteUrl: "https://wei-chen-7.github.io",
  email: "wchen29@wabash.edu",
  github: "https://github.com/Wei-Chen-7",
  linkedin: "https://www.linkedin.com/in/wei-chen/",
  status: "Open to summer 2027 research",
  // Drop the PDF into public/ (e.g. public/cv.pdf) and set this to "/cv.pdf".
  // The CV links appear in the hero and the contact section once it is set.
  cv: null as string | null,
};

/** Prefix a public/ asset path with the Pages base path (empty at the root). */
export function asset(path: string): string {
  return `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}${path}`;
}

const gh = (repo: string) => `https://github.com/Wei-Chen-7/${repo}`;

export const nav: Link[] = [
  { label: "Work", href: "/#work" },
  { label: "Simulations", href: "/#simulations" },
  { label: "Papers", href: "/#papers" },
  { label: "Contact", href: "/#contact" },
];

export const routes = {
  nmr: "/work/zero-field-nmr/",
  drifting: "/work/drifting-models/",
  powerMaps: "/work/power-maps/",
  essay: "/writing/every-start-ends-in-a-loop/",
};

/** The three pages about one piece of work each, in reading order. */
export const works: (Link & { line: string })[] = [
  {
    label: "Reading molecules at zero field",
    href: routes.nmr,
    line: "Neural networks that give back every answer a spectrum allows.",
  },
  {
    label: "Generating samples in one step",
    href: routes.drifting,
    line: "The field that drifting models learn from, live and adjustable.",
  },
  {
    label: "Loops and trees of a power map",
    href: routes.powerMaps,
    line: "What happens when you keep raising numbers to a power.",
  },
];

export const code = {
  nmr: gh("ZULF-Lab"),
  drifting: gh("Molab-competition"),
  powerMaps: gh("Map-kx-Modulo-m"),
  quantum: gh("quantum-algorithms"),
  site: gh("Wei-Chen-7.github.io"),
};

/** One simulation on the stage of the home page. The programs are in lib/sims. */
export type Sim = {
  id: SimId;
  title: string;
  body: string;
  /** What to try first, on the picture itself. */
  hint: string;
  /** What the picture shows, for anyone who cannot see it. */
  alt: string;
  /** What the arrow keys and the space bar do on it. */
  keys: string;
  links: Link[];
};

export const sims: Sim[] = [
  {
    id: "vortex-street",
    title: "Vortex street",
    body: "Air streaming past an obstacle, solved with the lattice Boltzmann method. Blow hard enough and the wake sheds one vortex from each side in turn.",
    hint: "Drag the cylinder through the wind",
    alt: "Vortices, glowing orange and silver in turn, curl away behind a round cylinder.",
    keys: "The arrow keys move the cylinder.",
    links: [{ label: "Code", href: gh("lattice-boltzmann") }],
  },
  {
    id: "three-bodies",
    title: "Three bodies",
    body: "Three equal stars chasing each other around one figure eight, held there by nothing but gravity. Move one by a hair and see how long the dance lasts.",
    hint: "Drag a star",
    alt: "Three glowing dots follow each other along a single figure-eight curve.",
    keys: "The arrow keys move the orange star.",
    links: [{ label: "Code", href: gh("orbital-mechanics") }],
  },
  {
    id: "percolation",
    title: "Percolation",
    body: "Fill a grid at random. Near 59.3% full, one cluster suddenly reaches from the top to the bottom.",
    hint: "Draw on the grid to join clusters",
    alt: "Random grey clusters merge until a ragged orange one connects the top edge to the bottom edge.",
    keys: "The arrow keys move a mark, and the space bar fills the cells under it.",
    links: [{ label: "Code", href: gh("percolation") }],
  },
  {
    id: "kicked-rotor",
    title: "Kicked rotor",
    body: "Every ring is an orbit that comes back for ever, and the grain between them is chaos. Past K = 0.97 the last barrier is gone and the classical rotor speeds up without limit, while the quantum one stops. My report measures where.",
    hint: "Press to start an orbit",
    alt: "Nested silver rings around a centre, surrounded by chains of smaller islands in a grainy grey sea. One orbit is lit orange.",
    keys: "The arrow keys pick another orbit, and the space bar runs it kick by kick.",
    links: [
      { label: "Report", href: `${gh("quantum-kicked-rotor")}/blob/main/report/report.pdf` },
      { label: "Code", href: gh("quantum-kicked-rotor") },
    ],
  },
  {
    id: "tunneling",
    title: "Tunneling",
    body: "A wavepacket without the energy to climb a barrier. Some of it gets through anyway.",
    hint: "Pull the barrier up or down",
    alt: "A glowing wave hits a white barrier. Most of it bounces back and a smaller wave carries on beyond.",
    keys: "The up and down arrow keys change the height of the barrier.",
    links: [{ label: "Code", href: gh("schrodinger-solver") }],
  },
  {
    id: "turing-patterns",
    title: "Turing patterns",
    body: "Two chemicals that feed on each other. One drop grows into spots that split like cells, or into stripes, bubbles or waves.",
    hint: "Draw with a drop of the second chemical",
    alt: "Glowing spots divide again and again until they fill the dark.",
    keys: "The arrow keys move a mark, and the space bar lets a drop fall there.",
    links: [{ label: "Code", href: gh("reaction-diffusion") }],
  },
  {
    id: "double-pendulum",
    title: "Double pendulum",
    body: "How soon it flips over, for every pair of starting angles: the first arm across, the second arm up. The black middle never does.",
    hint: "Press to let a pendulum go",
    alt: "A map with a smooth black centre whose edges break up into fine swirling bands of silver, and a small pendulum hanging over it.",
    keys: "The arrow keys change the starting angles, and the space bar lets the pendulum go.",
    links: [{ label: "Code", href: gh("chaotic-pendulum") }],
  },
  {
    id: "ising-model",
    title: "Ising model",
    body: "Spins that want to agree with their neighbors, and heat that will not let them. A small neural net reads the grid as you warm it. It never saw anything near the critical temperature, 2.27, and still finds it.",
    hint: "Press to flip a whole cluster of spins",
    alt: "A two-tone grid of spins in ragged patches. A glowing front spreads through one patch and turns it over.",
    keys: "The arrow keys move a mark, and the space bar flips the cluster under it.",
    links: [{ label: "Code", href: gh("ml-ising-phases") }],
  },
  {
    id: "ray-tracer",
    title: "Ray tracer",
    body: "Shadows, mirrors and glass, with every ray followed from the eye back to the light. I wrote it in NumPy, a whole image of rays at a time.",
    hint: "Push a ball, or turn the floor",
    alt: "Four balls on a chequered floor, one of them orange. The mirrored one in the middle reflects the other three.",
    keys: "The arrow keys walk around the scene.",
    links: [{ label: "Code", href: gh("raytracer") }],
  },
];

/** Titles and bodies may use <var>, <sup> and <sub>. */
export type Paper = { title: string; status: string; body: string; links: Link[] };

export const papers = {
  digraphs: {
    title:
      "Functional digraphs of the <span class='whole'>power-with-multiplier</span> map <var>f</var>(<var>x</var>) = <var>kx</var><sup><var>n</var></sup> mod <var>m</var>",
    status: "Manuscript in revision",
    body: "Loops, trees and fixed points of the map at the top of this page, in closed form.",
    links: [
      { label: "Summary", href: routes.powerMaps },
      { label: "Essay", href: routes.essay },
      { label: "Code", href: code.powerMaps },
    ],
  },
  matrices: {
    title: "Enumeration of 4 × <var>n</var> monotone matrices (OEIS A181198)",
    status: "Under review at the Electronic Journal of Combinatorics",
    body: "How many ways are there to fill a 4 × <var>n</var> grid with the numbers 1 to 4<var>n</var> so that every row, column and diagonal increases?",
    links: [{ label: "OEIS A181198", href: "https://oeis.org/A181198" }],
  },
} satisfies Record<string, Paper>;

/** One thing built. The home page gives the first four a picture each, in components of their own. */
export type Built = { title: string; body: string; links: Link[] };

export const built = {
  game: {
    title: "Eigen Rush",
    body: "A linear algebra reflex game. Watch a matrix bend the plane and say what it did.",
    links: [{ label: "Play", href: "https://wei-chen-7.github.io/Eigen-Rush/" }],
  },
  options: {
    title: "Greeks Lab",
    body: "Drag spot, volatility and time, and watch an option’s price and its Greeks reshape.",
    links: [{ label: "Open", href: "https://wei-chen-7.github.io/Greeks-Lab/" }],
  },
  circuits: {
    title: "Quantum circuits from scratch",
    body: "A statevector simulator in NumPy that runs Grover’s search and factors 15 and 21 with Shor’s algorithm.",
    links: [{ label: "Code", href: gh("quantum-algorithms") }],
  },
  study: {
    title: "Quantum study tool",
    body: "The app I study quantum mechanics with: notes, and problems with hidden solutions.",
    links: [{ label: "Open", href: "https://wei-chen-7.github.io/quantum-study-tool/" }],
  },
} satisfies Record<string, Built>;

export const builtToo: Built[] = [
  {
    title: "Trippit",
    body: "An AI trip planner for families with young kids, built with three teammates and pitched at Notre Dame.",
    links: [{ label: "Demo", href: "https://tripit-6c7s.onrender.com/" }],
  },
  {
    title: "Drug-expiry early warning",
    body: "A system that warns people before their medicine expires. Software copyright registered in 2024 (No. 2024SR0992467).",
    links: [],
  },
];

export type Line = { when: string; what: string; where: string };

export const education: Line[] = [
  { when: "From 2028", what: "B.S. in computer science", where: "Columbia University, through Wabash’s 3-2 Combined Plan" },
  { when: "2025 – 2028", what: "B.A. in physics and mathematics", where: "Wabash College. 4.0 GPA, first of 225. Full-tuition merit scholarship" },
  { when: "Summer 2026", what: "Networked autonomous systems", where: "Zhejiang University, SDG Global Summer School" },
  { when: "2025 – 2026", what: "Summer and winter exchange", where: "Hanyang University, Seoul" },
  { when: "2024 – 2025", what: "B.Eng., mechanical engineering", where: "Munster Technological University, Cork. First-class standing" },
];

export const experience: Line[] = [
  { when: "2026 – now", what: "Supplemental Instruction leader, Calculus II", where: "Wabash College" },
  { when: "Jul 2026 – now", what: "Intern Editor and Global Promotion Ambassador", where: "Journal of Reliability Science and Engineering, IOP Publishing" },
  { when: "Apr 2026 – now", what: "Section leader, Code in Place", where: "Stanford, a year after taking the course. Code in Place 2026, Code in Place X, Probability for AI" },
  { when: "2025 – now", what: "Research assistant, multimodal interaction data", where: "Shanghai Jiao Tong University, with Dr. Ren" },
  { when: "2025 – now", what: "Innovation consultant", where: "CIBE, Wabash College" },
  { when: "Jun – Sep 2026", what: "Visiting researcher, zero-field NMR", where: "Helmholtz-Institut Mainz" },
  { when: "Summer 2026", what: "Qiskit Global Summer School", where: "IBM Quantum, finished with the Quantum Excellence badge" },
  { when: "Summer 2025", what: "Investment and analytics intern", where: "AIA Group, Hong Kong" },
  { when: "2018 – 2024", what: "Founder, Way Volunteer Association", where: "Pingjiang, China. Over 100 members, 15 health campaigns" },
];
