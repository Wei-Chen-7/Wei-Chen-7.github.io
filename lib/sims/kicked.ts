/**
 * The classical kicked rotor, ported from
 * github.com/Wei-Chen-7/quantum-kicked-rotor: a kick of K sin(angle) to the
 * momentum, then a free turn by the momentum. The map is the same one full turn
 * further on, in the angle as well as in the momentum, so one square holds the
 * whole portrait and the stage repeats it.
 */

import { type Make } from "./engine";
import { Program, Sheet, palette } from "./gl";
import { silver } from "./ramp";

const TURN = 2 * Math.PI;
const LINE = 46; // starts on each symmetry line
const SETTLE = 300; // kicks before anything is drawn, to tell rings from chaos
const KICKS = 9000; // kicks of each orbit in the finished portrait
const MINE = 4000; // kicks of the orbit under the pointer

const fold = (x: number) => x - TURN * Math.floor(x / TURN);

/** Starts along the four symmetry lines of the map, where every island chain can be met. */
export function starts(perLine: number): { angle: Float64Array; momentum: Float64Array } {
  const [angle, momentum] = [new Float64Array(4 * perLine), new Float64Array(4 * perLine)];
  for (let i = 0; i < perLine; i++) {
    const p = -Math.PI + ((i + 0.5) * TURN) / perLine + 0.001;
    [Math.PI, 0, p / 2, p / 2 + Math.PI].forEach((a, line) => {
      angle[line * perLine + i] = fold(a);
      momentum[line * perLine + i] = p;
    });
  }
  return { angle, momentum };
}

export type Orbit = {
  /** Angle and momentum before each kick, the momentum not folded. */
  angle: Float64Array;
  momentum: Float64Array;
  /** How fast two neighbours part, per kick. About zero on a ring. */
  spread: number;
};

export function orbit(angle: number, momentum: number, force: number, kicks: number): Orbit {
  const path = { angle: new Float64Array(kicks + 1), momentum: new Float64Array(kicks + 1) };
  let [a, p, da, dp] = [fold(angle), momentum, Math.SQRT1_2, Math.SQRT1_2];
  let growth = 0;
  for (let n = 0; ; n++) {
    path.angle[n] = a;
    path.momentum[n] = p;
    if (n === kicks) break;
    dp += force * Math.cos(a) * da;
    da += dp;
    p += force * Math.sin(a);
    a = fold(a + p);
    const long = Math.hypot(da, dp);
    da /= long;
    dp /= long;
    if (n >= kicks / 2) growth += Math.log(long);
  }
  return { ...path, spread: growth / (kicks / 2) };
}

const SPRAY = `#version 300 es
layout(location = 0) in vec3 point;
uniform float size;
out float kind;
void main() {
  kind = point.z;
  gl_Position = vec4(point.xy * 2.0 - 1.0, 0.0, 1.0);
  gl_PointSize = size;
}`;

/* Red for the sea, green for the rings, blue for how near the middle a ring is. */
const DOT = `
in float kind;
uniform float size, weight;
out vec4 o;
void main() {
  vec2 d = (gl_PointCoord - 0.5) * size;
  float w = weight * exp(-dot(d, d) * 1.6);
  o = kind < 0.0 ? vec4(w, 0.0, 0.0, 0.0) : vec4(0.0, w, w * kind, 0.0);
}`;

const HALO = `
in float kind;
uniform float size, weight;
out vec4 o;
void main() {
  vec2 d = gl_PointCoord * 2.0 - 1.0;
  float w = max(0.0, 1.0 - dot(d, d));
  o = vec4(weight * w * w);
}`;

const LOOK = `
uniform sampler2D light, mine, colours;
uniform vec2 span;
uniform float sea, line;
out vec4 o;
void main() {
  vec2 at = (uv - 0.5) * span + 0.5;
  vec4 c = texture(light, at);
  vec3 colour = vec3(0.353, 0.353, 0.38) * 0.62 * (1.0 - exp(-c.r * sea));
  float ink = 1.0 - exp(-c.g * line);
  vec3 ring = texture(colours, vec2(0.42 + 0.58 * c.b / max(c.g, 1e-4), 0.5)).rgb;
  colour = mix(colour, ring, ink);
  float glow = texture(mine, at).r;
  colour = mix(colour, vec3(1.0, 0.353, 0.122), 1.0 - exp(-glow));
  o = vec4(mix(colour, vec3(1.0, 0.94, 0.91), 0.75 * smoothstep(3.0, 14.0, glow)), 1.0);
}`;

const make: Make = (stage, settings) => {
  const gl = stage.gl();
  const [dot, halo] = [DOT, HALO].map((source) => new Program(gl, source, SPRAY));
  const look = new Program(gl, LOOK);
  const colours = palette(gl, silver());
  const first = starts(LINE);
  const many = first.angle.length;
  const [angle, momentum] = [new Float64Array(many), new Float64Array(many)];
  const chaotic = new Uint8Array(many);
  const cloud = new Float32Array(3 * 120000);

  let force = settings.force;
  let period = 1; // CSS pixels to one full turn
  let light: Sheet;
  let mine: Sheet;
  let done = 0; // kicks in the portrait so far
  let wild = 0; // chaotic orbits
  let own: Orbit;
  let from: [number, number] = [Math.PI, 1.62]; // where the visitor's orbit begins
  let shown = MINE; // kicks of it drawn
  let due = MINE; // kicks of it that may be drawn by now
  let dirty = true;

  /** Kicks every orbit without drawing it, to see which ones are chaotic. */
  const begin = () => {
    angle.set(first.angle);
    momentum.set(first.momentum);
    wild = 0;
    for (let i = 0; i < many; i++) {
      let [a, p, da, dp, growth] = [angle[i], momentum[i], 1, 0, 0];
      for (let n = 0; n < SETTLE; n++) {
        dp += force * Math.cos(a) * da;
        da += dp;
        p += force * Math.sin(a);
        a = fold(a + p);
        if (n % 10 === 9) {
          const long = Math.abs(da) + Math.abs(dp);
          da /= long;
          dp /= long;
          if (n > SETTLE / 3) growth += Math.log(long);
        }
      }
      [angle[i], momentum[i]] = [a, p];
      chaotic[i] = growth / (SETTLE / 1.5) > 0.022 ? 1 : 0;
      wild += chaotic[i];
    }
    done = 0;
    light.clear();
  };

  const place = (a: number, p: number, kind: number, at: number): number => {
    const [x, y] = [a / TURN, fold(p + Math.PI) / TURN];
    let n = at;
    const put = (u: number, v: number) => {
      cloud[3 * n] = u;
      cloud[3 * n + 1] = v;
      cloud[3 * n++ + 2] = kind;
    };
    put(x, y);
    // What hangs over one edge of the square comes in again at the other.
    const edge = 6 / light.width;
    const [u, v] = [x < edge ? x + 1 : x > 1 - edge ? x - 1 : x, y < edge ? y + 1 : y > 1 - edge ? y - 1 : y];
    if (u !== x) put(u, y);
    if (v !== y) put(x, v);
    return n;
  };

  const more = (kicks: number) => {
    let n = 0;
    for (let i = 0; i < many; i++) {
      let [a, p] = [angle[i], momentum[i]];
      const kind = chaotic[i] ? -1 : 1 - Math.abs(first.momentum[i]) / Math.PI;
      for (let k = 0; k < kicks; k++) {
        p += force * Math.sin(a);
        a = fold(a + p);
        n = place(a, p, kind, n);
      }
      [angle[i], momentum[i]] = [a, fold(p + Math.PI) - Math.PI];
    }
    dot.spray({ size: 3 * stage.ratio, weight: 1 / stage.ratio }, light, cloud, n);
    done += kicks;
  };

  const trace = (to: number) => {
    if (to <= shown) return;
    let n = 0;
    for (let k = shown; k < to; k++) n = place(own.angle[k], own.momentum[k], 0, n);
    halo.spray({ size: 3.4 * stage.ratio, weight: 2.2 }, mine, cloud, n);
    halo.spray({ size: 15 * stage.ratio, weight: 0.028 }, mine, cloud, n);
    shown = to;
    dirty = true;
  };

  const launch = (slowly: boolean) => {
    own = orbit(from[0], from[1], force, MINE);
    mine.clear();
    shown = 0;
    due = slowly ? 1 : MINE;
    dirty = true;
  };

  const fit = () => {
    light?.dispose();
    mine?.dispose();
    period = Math.min(stage.width, stage.height);
    const size = Math.round(period * stage.ratio);
    light = new Sheet(gl, size, size, "RGBA16F");
    mine = new Sheet(gl, size, size, "RGBA16F");
    begin();
    launch(false);
  };

  const phase = (x: number, y: number): [number, number] => [
    fold(((x - stage.width / 2) / period) * TURN + Math.PI),
    fold(((stage.height / 2 - y) / period) * TURN + Math.PI) - Math.PI,
  ];
  const home = (): [number, number] => {
    const near = (v: number) => v - TURN * Math.round(v / TURN);
    return [stage.width / 2 + (near(from[0] - Math.PI) / TURN) * period, stage.height / 2 - (near(from[1]) / TURN) * period];
  };

  fit();

  return {
    fit,
    frame(ms) {
      if (![dot, halo, look].every((p) => p.ready)) return true;
      if (done < KICKS) {
        more(done ? 300 : 420);
        dirty = true;
      }
      if (due < MINE) due = Math.min(MINE, due * Math.exp(ms / 420) + ms / 60);
      trace(Math.floor(due));

      const { ink, width, height, ratio } = stage;
      ink.clearRect(0, 0, width, height);
      if (due < MINE && shown > 0) {
        const k = shown - 1;
        const x = width / 2 + ((own.angle[k] - Math.PI) / TURN) * period;
        const y = height / 2 - ((fold(own.momentum[k] + Math.PI) - Math.PI) / TURN) * period;
        ink.fillStyle = "#fff0e8";
        for (const side of [-1, 0, 1]) {
          ink.beginPath();
          ink.arc(x + side * period, y, 5, 0, TURN);
          ink.fill();
        }
      }
      if (dirty) {
        // As the portrait fills, each hit counts for less: it settles instead of getting brighter.
        const area = light.width * light.width;
        const sea = (0.55 * area) / Math.max(1, done * wild * (1.96 / ratio));
        look.paint(
          { light: light.textures[0], mine: mine.textures[0], colours, span: [width / period, height / period], sea, line: Math.max(0.55, 900 / done) },
          null
        );
      }
      dirty = false;
      return done < KICKS || shown < MINE;
    },
    set(_, value) {
      force = value;
      begin();
      launch(false);
    },
    press(x, y) {
      from = phase(x, y);
      launch(true);
    },
    drag(x, y) {
      const to = phase(x, y);
      if (Math.hypot(to[0] - from[0], to[1] - from[1]) < 0.02) return;
      from = to;
      launch(false);
    },
    release() {},
    hover(at) {
      if (!at || due < 200) return;
      from = phase(...at);
      launch(false);
    },
    hand: () => ({ at: home(), keys: "point" }),
    read() {
      const k = Math.max(0, shown - 1);
      const gained = own.momentum[k] - own.momentum[0];
      return [
        { value: own.spread > 0.01 ? "Chaotic" : "On a ring", label: "The orange orbit" },
        {
          value: `${gained < 0 ? "−" : "+"}${Math.abs(gained).toFixed(1)}`,
          label: `Momentum gained in ${(k + 1).toLocaleString("en-US")} kicks`,
        },
      ];
    },
    dispose() {
      [light, mine, dot, halo, look].forEach((thing) => thing.dispose());
      gl.deleteTexture(colours);
    },
  };
};

export default make;
