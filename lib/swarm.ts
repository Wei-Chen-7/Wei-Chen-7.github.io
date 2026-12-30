/**
 * The cloud of glowing points on the page about drifting models, computed live
 * and drawn on a canvas. It learns whatever somebody draws, while they draw it,
 * and it can be picked up, carried and dropped. Places are in the units of the data.
 */

import {
  driftingField,
  endsOf,
  gaussian,
  GREETING,
  LATE,
  lengthOf,
  reachAt,
  sampleLines,
  sampleTarget,
  seeded,
  sizeAt,
  STEPS,
  type Kernel,
  type Line,
  type Target,
} from "./drifting";
import { watch } from "./sight";

export type Shape = Target | "yours";
export type Rules = { shape: Shape; tau: number; anneal: boolean; kernel: Kernel };

const MOST = 420; // glowing points, on a large picture
const LEAST = 260; // and on a small one, where as many would run into each other
const DATA = 1400; // grey ones, in order along the shape
const STEP_MS = 24;
const FAST = 0.9; // how far a point may go in that time
const WORK = 8; // ms that each frame may spend on the next step
const TOUCH_UP = 14; // after a change of the rules, the points take the steps from this one on again
const DRAWN = 14; // and those from this one on after each piece of a line
const FADE = 400; // ms until a line has turned into grey points
const PLENTY = 60; // more line than this would leave the points far apart
const VIEW = 4.75; // half the height of the picture
const GATHER = 260; // ms the points get to come to the hand, however short the press
const FLIGHT = 340; // ms they get to go where a button sends them
const SLICE = 40; // ms of work in one go when the way is not shown

type Place = [number, number];

/** Where the pen of the greeting is, and when: it writes about twenty units a second. */
const script: { at: Place; ms: number; fresh: boolean }[] = [];
for (const line of GREETING)
  line.forEach((at, i) => {
    const before = script[script.length - 1] ?? { at, ms: 0 };
    const way = Math.hypot(at[0] - before.at[0], at[1] - before.at[1]);
    script.push({ at, ms: before.ms + 50 * way, fresh: i === 0 });
  });

export function makeSwarm(canvas: HTMLCanvasElement, rules: Rules, isCalm: () => boolean) {
  const ctx = canvas.getContext("2d")!;
  /** One unit of the data, in CSS pixels. */
  const unit = () => Math.min(canvas.clientWidth, canvas.clientHeight) / (2 * VIEW);
  const count = Math.round(Math.min(MOST, Math.max(LEAST, 8 * unit())));
  const every = count > 350 ? 5 : 7; // a step looks at one in this many of the grey points
  const spark = document.createElement("canvas"); // one small light. Where many meet, they add up to white
  const dust = document.createElement("canvas"); // the grey points, drawn once for as long as they stay the same
  let dusted: Float64Array | null = null; // the points it shows
  const random = seeded(7);

  const lines: Line[] = []; // what is drawn: the greeting, until a visitor draws something
  let answered = false; // and then they have
  let greeting: { ms: number; next: number } | null = null; // how far it is written, while it is
  let pen = false; // a line is being drawn right now
  let ink = 0; // how much of the lines themselves is seen, 0 to 1
  let faint = 0; // how much of them stays: something, where the points are too few to show the drawing alone

  const x = new Float64Array(count * 2);
  const was = new Float64Array(count * 2);
  const next = new Float64Array(count * 2);
  const loose = Float64Array.from(x, () => 0.24 * gaussian(random)); // how the points lie in a hand
  const goals = new Float64Array(count * 2).fill(NaN); // where a point is on its way to, when it is not the field that moves it
  const batch = new Float64Array((2 * DATA) / every);
  const push = new Float64Array(count * 2);
  let step = 0;
  let reaches: number[] = []; // what is left to do for the next step
  let ready = 0; // and how much of the first of these has been worked out, in numbers of x
  let done = false; // the next step is there
  let part = 0; // how far the picture is between the last step and the next, 0 to 1
  let pace = STEP_MS; // how long a step is shown: longer where a computer needs longer for the next one
  let wait = 0; // how long the next one has been worked on
  let hand: { at: Place; lie: Float64Array; until: number } | null = null; // until: Infinity while it is closed
  let quietly = isCalm(); // straight to the end, without showing the way: the points stay until they can be there
  let arrived = !quietly; // on a quiet page they first appear when they are there
  let frame = 0;
  let seen = false;
  let near = false; // it is well in view, so that nobody misses the greeting
  let last = 0;

  const sample = () =>
    rules.shape === "yours" ? sampleLines(lines, DATA, random) : sampleTarget(rules.shape, DATA, random);
  if (rules.shape === "yours" && !quietly) greeting = { ms: 0, next: 0 };
  else lines.push(...GREETING);
  let data = sample();
  let stale = false; // the lines have grown since these points were taken from them

  const resting = () => step >= STEPS || !(data.length || stale);
  /** The step to begin with, on the way to a shape. A drawing takes fewer of them, because each does more: see `prepare`. */
  const first = () => (rules.shape === "yours" ? DRAWN : 0);

  /**
   * The field takes no points across a wide gap, because from far away it pulls all of them the same way. So the pen brings
   * them: each line gets the share it is due from the lines that have too many, and the field arranges them there.
   */
  const share = () => {
    const ends = endsOf(lines, DATA);
    const due = ends.map((end, k) => ((end - (ends[k - 1] ?? 0)) * count) / DATA);
    const has = lines.map((): number[] => []);
    for (let i = 0; i < x.length; i += 2) {
      const at = Number.isNaN(goals[i]) ? x : goals;
      let least = Infinity;
      let owner = 0;
      for (let j = 0, k = 0; j < DATA; j += every) {
        while (j >= ends[k]) k++;
        const d = (at[i] - data[2 * j]) ** 2 + (at[i + 1] - data[2 * j + 1]) ** 2;
        if (d < least) {
          least = d;
          owner = k;
        }
      }
      has[owner].push(i);
    }
    const any = (of: number[]) => of.splice(Math.floor(random() * of.length), 1)[0];
    const spare: number[] = [];
    has.forEach((mine, k) => {
      for (let more = Math.floor(mine.length - due[k]); more > 0; more--) spare.push(any(mine));
    });
    has.forEach((mine, k) => {
      const less = Math.round(due[k] - mine.length);
      if (less < 1 + 0.05 * due[k]) return;
      const start = ends[k - 1] ?? 0;
      for (let n = 0; n < less && spare.length; n++) {
        const i = any(spare);
        const j = start + Math.floor(random() * (ends[k] - start));
        goals[i] = data[2 * j];
        goals[i + 1] = data[2 * j + 1];
      }
    });
  };

  /** Works out the next step for some of the points. */
  const prepare = (points: number) => {
    if (!reaches.length) {
      if (stale) {
        data = sample();
        const long = lines.reduce((sum, line) => sum + lengthOf(line), 0);
        faint = Math.min(0.4, Math.max(0, long / PLENTY - 1) * 0.3);
      }
      stale = false;
      next.set(x);
      // The reach falls from step to step. For a drawing every step runs through all of the fall instead, until the last few:
      // so the points stay close behind the pen. A slow computer makes larger leaps.
      const at = (step: number) => (rules.anneal ? reachAt(step, rules.tau) : rules.tau);
      const slow = pace > 3 * STEP_MS;
      const turns = pen ? (slow ? 3 : 5) : slow ? 5 : 8;
      const all = rules.shape === "yours" && step < LATE;
      reaches = all ? Array.from({ length: turns }, (_, i) => at((LATE * i) / (turns - 1))) : [at(step)];
      if (all && rules.anneal && lines.length > 1) share();
    }
    if (!ready) {
      const from = Math.floor(random() * every);
      for (let i = 0; i < batch.length; i += 2) {
        batch[i] = data[every * i + 2 * from];
        batch[i + 1] = data[every * i + 2 * from + 1];
      }
    }
    const to = Math.min(x.length, ready + 2 * points);
    driftingField(next.subarray(ready, to), batch, next, reaches[0], rules.kernel, push.subarray(ready, to));
    ready = to % x.length;
    if (ready) return;
    const size = sizeAt(step);
    for (let i = 0; i < x.length; i++) next[i] += size * push[i];
    reaches.shift();
    done = !reaches.length;
    if (!done) return;
    for (let i = 0; i < x.length; i += 2) {
      const led = !Number.isNaN(goals[i]);
      const [a, b] = led ? [goals[i] - x[i], goals[i + 1] - x[i + 1]] : [next[i] - x[i], next[i + 1] - x[i + 1]];
      const far = Math.hypot(a, b);
      const own = 0.7 + 0.6 * ((0.309 * i) % 1); // the pace of this one, or they would fly in formation
      const most = led ? own * Math.max(FAST, far / 4) : FAST;
      const less = Math.min(1, (most * pace) / STEP_MS / far);
      next[i] = x[i] + a * less;
      next[i + 1] = x[i + 1] + b * less;
      if (led && less === 1) goals[i] = goals[i + 1] = NaN;
    }
  };
  const advance = () => {
    if (!quietly) was.set(x);
    x.set(next);
    step += quietly ? 1 : Math.min(2, Math.round(pace / STEP_MS)); // half of the steps still ends in the same shape
    done = false;
  };
  /** The points begin at this step, from wherever they are seen now. */
  const begin = (at: number) => {
    for (let i = 0; i < x.length; i++) x[i] = was[i] + (x[i] - was[i]) * part;
    was.set(x);
    step = at;
    reaches = [];
    ready = part = wait = 0;
    done = false;
    goals.fill(NaN);
    last = performance.now();
  };

  /** The pen is put down here, or goes on to here. */
  const put = (at: Place, fresh: boolean) => {
    if (fresh || !lines.length) lines.push([]);
    const line = lines[lines.length - 1];
    const end = line[line.length - 1];
    if (end && Math.hypot(at[0] - end[0], at[1] - end[1]) < 0.05) return;
    if (resting()) begin(DRAWN);
    line.push(at);
    step = Math.min(step, DRAWN);
    pen = stale = true;
  };
  const write = (ms: number) => {
    if (!greeting) return;
    greeting.ms += ms;
    for (; greeting.next < script.length; greeting.next++) {
      const { at, ms, fresh } = script[greeting.next];
      if (ms > greeting.ms) return;
      put(at, fresh);
    }
    greeting = null;
    pen = false;
  };

  const light = (u: number) => {
    const r = 8 * u;
    spark.width = spark.height = Math.ceil(2 * r);
    const pen = spark.getContext("2d")!;
    const fill = pen.createRadialGradient(r, r, 0, r, r, r);
    fill.addColorStop(0, "rgba(255, 226, 210, 1)");
    fill.addColorStop(0.16, "rgba(255, 128, 72, 0.95)");
    fill.addColorStop(0.3, "rgba(255, 90, 31, 0.42)");
    fill.addColorStop(1, "rgba(255, 90, 31, 0)");
    pen.fillStyle = fill;
    pen.fillRect(0, 0, 2 * r, 2 * r);
  };
  /** The lines as they were drawn, for as long as the pen is down and a moment longer. */
  const trace = (s: number, u: number) => {
    ctx.beginPath();
    for (const line of lines) {
      const at = line.map(([a, b]): Place => [canvas.width / 2 + a * s, canvas.height / 2 - b * s]);
      ctx.moveTo(...at[0]);
      for (let i = 1; i < at.length - 1; i++)
        ctx.quadraticCurveTo(...at[i], (at[i][0] + at[i + 1][0]) / 2, (at[i][1] + at[i + 1][1]) / 2);
      ctx.lineTo(...at[at.length - 1]);
    }
    ctx.strokeStyle = `rgba(255, 255, 255, ${0.6 * ink})`;
    ctx.lineWidth = 2.5 * u;
    ctx.lineCap = ctx.lineJoin = "round";
    ctx.stroke();
  };
  const draw = () => {
    const { width: W, height: H } = canvas;
    if (!W || !H) return;
    const s = Math.min(H, W) / (2 * VIEW);
    const u = W / canvas.clientWidth;
    if (dusted !== data && ink < 1) {
      dusted = data;
      dust.width = W; // which also wipes it
      dust.height = H;
      const pen = dust.getContext("2d")!;
      pen.fillStyle = "rgba(255, 255, 255, 0.34)";
      for (let i = 0; i < data.length; i += 2)
        pen.fillRect(W / 2 + data[i] * s - 0.75 * u, H / 2 - data[i + 1] * s - 0.75 * u, 1.5 * u, 1.5 * u);
    }
    ctx.clearRect(0, 0, W, H);
    if (ink < 1) {
      ctx.globalAlpha = 1 - ink;
      ctx.drawImage(dust, 0, 0);
      ctx.globalAlpha = 1;
    }
    if (ink) trace(s, u);
    if (quietly && !arrived) return;
    ctx.globalCompositeOperation = "lighter";
    const r = spark.width / 2;
    for (let i = 0; i < x.length; i += 2) {
      const [a, b] = [was[i] + (x[i] - was[i]) * part, was[i + 1] + (x[i + 1] - was[i + 1]) * part];
      ctx.drawImage(spark, W / 2 + a * s - r, H / 2 - b * s - r);
    }
    ctx.globalCompositeOperation = "source-over";
  };

  const tick = (now: number) => {
    frame = 0;
    const ms = Math.min(50, Math.max(0, now - last)); // a frame can count from before the press that asked for it
    last = now;
    if (near) write(ms);
    const least = rules.shape === "yours" ? faint : 0;
    ink = pen ? 1 : Math.max(least, ink - ms / FADE);
    if (hand && now >= hand.until) {
      hand = null;
      begin(first());
    }
    if (hand) {
      const go = 1 - Math.exp(-ms / 62);
      for (let i = 0; i < x.length; i++) x[i] += (hand.at[i % 2] + hand.lie[i] - x[i]) * go;
      was.set(x);
      part = 0;
    } else if (quietly) {
      const until = performance.now() + SLICE;
      while (!resting() && performance.now() < until) {
        while (!done) prepare(count);
        advance();
      }
      if (resting()) {
        was.set(x);
        arrived = true;
        quietly = isCalm();
      }
    } else if (!resting()) {
      // One step is shown while the next is worked out, a little in every frame. So a slow computer takes longer, but does not stutter.
      if (!done) {
        const until = performance.now() + WORK;
        while (!done && performance.now() < until) prepare(20);
        wait += ms;
      }
      part += ms / pace;
      if (part >= 1 && done) {
        advance();
        part = resting() ? 1 : Math.min(0.9, part - 1);
        pace = Math.max(STEP_MS, wait);
        wait = 0;
      }
      part = Math.min(1, part);
    }
    draw();
    if (hand || ink > least || !resting() || (greeting && near)) wake();
  };
  const wake = () => {
    if (frame || !seen) return;
    frame = requestAnimationFrame(tick);
  };

  const fit = () => {
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(canvas.clientWidth * ratio);
    canvas.height = Math.round(canvas.clientHeight * ratio);
    dusted = null;
    light(ratio);
    draw();
  };
  x.set(loose);
  was.set(x);
  step = first();
  const size = new ResizeObserver(fit);
  size.observe(canvas);
  const eyes = [
    watch(canvas, (now) => {
      seen = now;
      cancelAnimationFrame(frame);
      frame = 0;
      last = performance.now();
      wake();
    }),
    watch(
      canvas,
      (now) => {
        near = now;
        last = performance.now();
        wake();
      },
      "-20% 0px"
    ),
  ];

  const go = (at: number) => {
    begin(at);
    quietly = isCalm();
    wake();
  };
  /** Sends the points somewhere, and lets go of them there. */
  const send = (lie: Float64Array) => {
    last = performance.now();
    quietly = isCalm();
    hand = quietly ? null : { at: [0, 0], lie, until: last + FLIGHT };
    if (quietly) {
      x.set(lie);
      was.set(lie);
      begin(first());
    }
    wake();
  };

  return {
    /** From a place on the canvas, in CSS pixels, to the units of the data. */
    place(px: number, py: number): Place {
      const s = unit();
      return [(px - canvas.clientWidth / 2) / s, (canvas.clientHeight / 2 - py) / s];
    },
    change(next: Partial<Rules>) {
      const other = next.shape !== undefined && next.shape !== rules.shape;
      Object.assign(rules, next);
      if (other) {
        if (!answered) lines.splice(0, lines.length, ...GREETING); // all of it, however far it had come
        greeting = null;
        pen = stale = false;
        ink = 0;
        data = sample();
        if (data.length) go(first());
        else send(loose);
      } else if (next.anneal !== undefined) send(loose);
      else go(Math.min(step, TOUCH_UP));
    },
    /** The hand closes here, moves, and opens again. */
    grip(at: Place) {
      begin(0);
      hand = { at, lie: loose, until: Infinity };
      wake();
    },
    carry(at: Place) {
      if (hand) hand.at = at;
    },
    drop() {
      if (hand) hand.until = performance.now() + (isCalm() ? 0 : GATHER);
      quietly = isCalm();
      wake();
    },
    /** A visitor puts the pen down here, moves it, and lifts it again. */
    line(at: Place, fresh: boolean) {
      if (rules.shape !== "yours") return; // somebody chose another shape in the middle of a line
      if (!answered) lines.length = 0;
      answered = true;
      greeting = hand = null;
      quietly = false;
      arrived = true;
      put(at, fresh);
      wake();
    },
    lift() {
      pen = false;
      wake();
    },
    /** Takes away what was drawn, and calls the points back to the middle. */
    clear() {
      answered = true;
      greeting = null;
      pen = stale = false;
      lines.length = ink = faint = 0;
      data = new Float64Array(0);
      send(loose);
    },
    /** Throws the points all over the picture. Asked for, so everybody sees them find their way back. */
    scatter() {
      const room = [canvas.clientWidth, canvas.clientHeight].map((v) => (0.47 * v) / unit());
      send(Float64Array.from(x, (_, i) => (2 * random() - 1) * room[i % 2]));
      quietly = false;
    },
    dispose() {
      cancelAnimationFrame(frame);
      seen = false;
      size.disconnect();
      eyes.forEach((close) => close());
    },
  };
}

export type Swarm = ReturnType<typeof makeSwarm>;
