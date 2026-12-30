/**
 * How soon a double pendulum flips over, for every pair of starting angles,
 * ported from github.com/Wei-Chen-7/chaotic-pendulum. The graphics card swings
 * one pendulum for each point of the map, by the same Runge-Kutta steps; the
 * one in the visitor's hand is swung here. Angles repeat after a full turn, and
 * so does the map.
 */

import { clamp, ease, tail, type Make } from "./engine";
import { Pair, Program, Sheet, palette } from "./gl";
import { EMBER, HOT, WHITE, silver } from "./ramp";

const TURN = 2 * Math.PI;
const GRAVITY = 9.81;
const DT = 0.01;
const LONGEST = 40; // seconds after which the map gives up waiting
const SKETCH = 6; // seconds that are worked out at once, coarsely, while a slider moves

/** Two angles and how fast they change, for rods of length 1 and arm with weights 1 and weight at their ends. */
export type Swing = [number, number, number, number];

let [du, dv] = [0, 0]; // how fast the speeds change, from the last call of pull
function pull(a: number, b: number, u: number, v: number, weight: number, arm: number) {
  const [c, s] = [Math.cos(a - b), Math.sin(a - b)];
  const p = -weight * arm * v * v * s - (1 + weight) * GRAVITY * Math.sin(a);
  const q = u * u * s - GRAVITY * Math.sin(b);
  const det = arm * (1 + weight - weight * c * c);
  du = (p * arm - weight * arm * c * q) / det;
  dv = ((1 + weight) * q - c * p) / det;
}

/** One step of Runge and Kutta's method, written out: there are thousands at every move of the visitor's hand. */
export function swing([a, b, u, v]: Swing, weight: number, arm: number, dt = DT): Swing {
  const h = dt / 2;
  pull(a, b, u, v, weight, arm);
  const [p1, q1] = [du, dv];
  const [u2, v2] = [u + h * p1, v + h * q1];
  pull(a + h * u, b + h * v, u2, v2, weight, arm);
  const [p2, q2] = [du, dv];
  const [u3, v3] = [u + h * p2, v + h * q2];
  pull(a + h * u2, b + h * v2, u3, v3, weight, arm);
  const [p3, q3] = [du, dv];
  const [u4, v4] = [u + dt * p3, v + dt * q3];
  pull(a + dt * u3, b + dt * v3, u4, v4, weight, arm);
  const part = dt / 6;
  return [
    a + part * (u + 2 * u2 + 2 * u3 + u4),
    b + part * (v + 2 * v2 + 2 * v3 + v4),
    u + part * (p1 + 2 * p2 + 2 * p3 + du),
    v + part * (q1 + 2 * q2 + 2 * q3 + dv),
  ];
}

export const flipped = (s: Swing) => Math.abs(s[0]) > Math.PI || Math.abs(s[1]) > Math.PI;

/** Seconds until either rod goes over the top, let go from rest. Null when it does not within the time given. */
export function timeToFlip(a: number, b: number, weight = 1, arm = 1, longest = LONGEST): number | null {
  let s: Swing = [a, b, 0, 0];
  for (let n = 1; n * DT <= longest + 1e-9; n++) {
    s = swing(s, weight, arm);
    if (flipped(s)) return n * DT;
  }
  return null;
}

const START = `
layout(location = 0) out vec4 state;
layout(location = 1) out vec4 told;
void main() {
  state = vec4((uv - 0.5) * 6.283185307, 0.0, 0.0);
  told = vec4(0.0);
}`;

export const STEP = `
uniform sampler2D now, before;
uniform float weight, arm, clock, dt;
uniform int steps;
layout(location = 0) out vec4 state;
layout(location = 1) out vec4 told; /* when it flipped, 0 for not yet */

vec4 slope(vec4 s) {
  float c = cos(s.x - s.y), n = sin(s.x - s.y);
  float p = -weight * arm * s.w * s.w * n - (1.0 + weight) * 9.81 * sin(s.x);
  float q = s.z * s.z * n - 9.81 * sin(s.y);
  float det = arm * (1.0 + weight - weight * c * c);
  return vec4(s.zw, (p * arm - weight * arm * c * q) / det, ((1.0 + weight) * q - c * p) / det);
}

void main() {
  ivec2 at = ivec2(gl_FragCoord.xy);
  vec4 s = texelFetch(now, at, 0);
  float t = texelFetch(before, at, 0).r;
  for (int i = 0; i < steps && t == 0.0; i++) {
    vec4 a = slope(s), b = slope(s + 0.5 * dt * a), c = slope(s + 0.5 * dt * b), d = slope(s + dt * c);
    s += dt / 6.0 * (a + 2.0 * b + 2.0 * c + d);
    if (max(abs(s.x), abs(s.y)) > 3.14159265) t = clock + dt * float(i + 1);
  }
  state = s;
  told = vec4(t);
}`;

const LOOK = `
uniform sampler2D fine, sketch, colours;
uniform vec2 span;
uniform float clock, dim;
out vec4 o;
void main() {
  vec2 at = (uv - 0.5) * span + 0.5;
  float t = texture(fine, at).r;
  float rough = texture(sketch, at).r;
  bool known = t > 0.0 && t <= clock;
  if (!known) t = rough > clock ? rough : 0.0;
  vec3 colour = vec3(0.0);
  if (t > 0.0) {
    /* the sooner the brighter; half of all that ever flip have done so after 2.5 s */
    colour = texture(colours, vec2(0.09 + 0.83 / (1.0 + t * t / 6.25), 0.5)).rgb;
    /* those that are going over just now */
    if (known) colour = mix(colour, vec3(1.0, 0.353, 0.122), exp(-(clock - t) / (0.12 + 0.1 * t)));
  }
  o = vec4(colour * dim, 1.0);
}`;

const make: Make = (stage, settings) => {
  const gl = stage.gl();
  const { ink } = stage;
  const [start, step, look] = [START, STEP, LOOK].map((source) => new Program(gl, source));
  const colours = palette(gl, silver());
  let { weight, arm } = settings;
  let period = 1; // CSS pixels to one full turn
  let fine: Pair;
  let sketch: Pair;
  let clock = 0; // seconds that the fine map has got to
  let begin = true;

  let chosen: [number, number] = [0, 0]; // the point of the map, in CSS pixels
  let hung: [number, number] = [0, 0]; // where its pendulum hangs: there too, as long as it has room to swing
  let from: [number, number] = [0, 0]; // the angles it is held at
  let bob: Swing = [0, 0, 0, 0];
  let mode: "held" | "swinging" | "gone" = "held";
  let alpha = 0;
  let time = 0; // since it was let go
  let flips: number | null = null;
  let path: [number, number][] = [];
  let ring = 0; // ms since it went over, for the ring that marks it
  let alone = true; // nobody has touched it yet

  const near = (a: number) => a - TURN * Math.round(a / TURN);
  const angles = (x: number, y: number): [number, number] => [
    near(((x - stage.width / 2) / period) * TURN),
    near(((stage.height / 2 - y) / period) * TURN),
  ];
  const rod = () => Math.min(92, period * 0.16);
  const hang = (x: number, y: number) => {
    const reach = rod() * (1 + arm) + 14;
    const inside = (v: number, size: number) => clamp(v, Math.min(reach, size / 2), Math.max(size - reach, size / 2));
    chosen = [x, y];
    hung = [inside(x, stage.width), inside(y, stage.height)];
    from = angles(x, y);
    bob = [...from, 0, 0];
    flips = timeToFlip(...from, weight, arm);
    mode = "held";
    [time, ring, path] = [0, 0, []];
  };
  const fit = () => {
    fine?.dispose();
    sketch?.dispose();
    period = Math.min(stage.width, stage.height);
    const size = Math.min(720, Math.round(period));
    fine = new Pair(gl, size, size, "RGBA32F", 2);
    sketch = new Pair(gl, Math.round(size / 4), Math.round(size / 4), "RGBA32F", 2);
    begin = true;
    hang(stage.width / 2 + 0.31 * period, stage.height / 2 - 0.2 * period);
  };
  const advance = (pair: Pair, at: number, dt: number, steps: number) => {
    const [now, before] = pair.now.textures;
    step.paint({ now, before, weight, arm, clock: at, dt, steps }, pair.next);
    pair.swap();
  };
  fit();

  return {
    fit,
    ends: () => true,
    ready: () => !stage.calm || clock >= LONGEST,
    frame(ms) {
      if (![start, step, look].every((p) => p.ready)) return true;
      if (begin) {
        for (const pair of [fine, sketch]) start.paint({}, pair.now);
        advance(sketch, 0, 2 * DT, Math.round(SKETCH / (2 * DT)));
        clock = 0;
        begin = false;
      } else if (clock < LONGEST) {
        const steps = 12;
        advance(fine, clock, DT, steps);
        clock += steps * DT;
      } else if (clock < LONGEST + 24) clock += ms / 40; // let the last of the glow die down

      // The pendulum itself.
      if (alone && !stage.calm && clock > 9 && mode === "held") mode = "swinging";
      if (mode === "swinging") {
        const until = time + Math.min(ms, 40) / 1000;
        for (; time < until; time += DT) {
          const before = flipped(bob);
          bob = swing(bob, weight, arm);
          if (!before && flipped(bob) && !ring) ring = 1;
          path.push([bob[0], bob[1]]);
        }
        if (path.length > 70) path = path.slice(-70);
        if (ring) ring += ms;
        if ((flips !== null && time > flips + 2.2) || time > 16) mode = "gone";
      }
      const aim = mode === "gone" ? 0 : 1;
      alpha += (aim - alpha) * ease(ms, aim ? 90 : 420);

      const { width, height } = stage;
      look.paint(
        {
          fine: fine.now.textures[1], sketch: sketch.now.textures[1], colours,
          span: [width / period, height / period], clock, dim: 1 - 0.38 * alpha,
        },
        null
      );
      ink.clearRect(0, 0, width, height);
      if (alpha > 0.01) {
        const long = rod();
        if (Math.hypot(chosen[0] - hung[0], chosen[1] - hung[1]) > 1) {
          ink.globalAlpha = alpha;
          for (const [colour, wide] of [["#000000aa", 6], [WHITE, 2]] as const) {
            ink.strokeStyle = colour;
            ink.lineWidth = wide;
            ink.beginPath();
            ink.arc(...chosen, 7, 0, TURN);
            ink.stroke();
          }
        }
        const ends = ([a, b]: number[]): [number, number, number, number] => {
          const [x, y] = [hung[0] + long * Math.sin(a), hung[1] + long * Math.cos(a)];
          return [x, y, x + long * arm * Math.sin(b), y + long * arm * Math.cos(b)];
        };
        ink.lineCap = ink.lineJoin = "round";
        tail(ink, path.map((p) => ends(p).slice(2) as [number, number]), 5, EMBER, 0.8 * alpha);
        const [x1, y1, x2, y2] = ends(bob);
        const line = () => {
          ink.beginPath();
          ink.moveTo(...hung);
          ink.lineTo(x1, y1);
          ink.lineTo(x2, y2);
          ink.stroke();
        };
        ink.globalAlpha = alpha;
        ink.strokeStyle = "#000000aa";
        ink.lineWidth = 9;
        line();
        ink.strokeStyle = WHITE;
        ink.lineWidth = 3;
        line();
        const dot = (x: number, y: number, r: number, colour: string) => {
          ink.fillStyle = colour;
          ink.beginPath();
          ink.arc(x, y, r, 0, TURN);
          ink.fill();
        };
        dot(...hung, 3.5, WHITE);
        dot(x1, y1, 11, "#000000aa");
        dot(x1, y1, 8, EMBER);
        const low = 8 * Math.cbrt(weight);
        dot(x2, y2, low + 3, "#000000aa");
        dot(x2, y2, low, EMBER);
        if (ring && ring < 900) {
          const t = ring / 900;
          ink.globalAlpha = alpha * (1 - t);
          ink.strokeStyle = HOT;
          ink.lineWidth = 2;
          ink.beginPath();
          ink.arc(...hung, long * (1 + arm) * (0.4 + 0.75 * t), 0, TURN);
          ink.stroke();
        }
        ink.globalAlpha = 1;
      }
      return clock < LONGEST + 24 || mode === "swinging" || Math.abs(aim - alpha) > 0.01;
    },
    set(name, value) {
      if (name === "arm") arm = value;
      else weight = value;
      begin = true;
      hang(...chosen);
    },
    press(x, y) {
      alone = false;
      hang(x, y);
    },
    drag: (x, y) => hang(x, y),
    release() {
      mode = "swinging";
    },
    hover(at) {
      if (!at) return;
      // One that has just been let go may swing for as long as the hand stays near it.
      if (mode === "swinging" && !alone && Math.hypot(at[0] - chosen[0], at[1] - chosen[1]) < 48) return;
      alone = false;
      hang(...at);
    },
    hand: () => ({ at: chosen, keys: "point" }),
    read() {
      const degrees = (v: number) => `${Math.round((v * 180) / Math.PI)}°`.replace("-", "−");
      return [
        { value: flips === null ? `Not within ${LONGEST} s` : `${flips.toFixed(2)} s`, label: "Let go, it flips over after" },
        { value: `${degrees(from[0])}, ${degrees(from[1])}`, label: "Starting angles" },
      ];
    },
    dispose() {
      [fine, sketch, start, step, look].forEach((thing) => thing.dispose());
      gl.deleteTexture(colours);
    },
  };
};

export default make;
