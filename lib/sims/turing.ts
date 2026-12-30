/**
 * The Gray-Scott reaction, ported from github.com/Wei-Chen-7/reaction-diffusion:
 * one substance is fed in, the other eats it and is taken away, and both
 * spread. Same diffusion rates, steps and edges that wrap round.
 */

import { dice, type Make } from "./engine";
import { Pair, Probe, Program, SMOOTHLY, Sheet, palette } from "./gl";
import { glow } from "./ramp";

/** How much is fed in and taken away. From rdsolver/presets.py. */
export const KINDS: [name: string, feed: number, kill: number][] = [
  ["Cells", 0.0367, 0.0649],
  ["Stripes", 0.055, 0.062],
  ["Bubbles", 0.03, 0.062],
  ["Waves", 0.014, 0.054],
];

export const STEP = `
uniform sampler2D now;
uniform ivec2 size;
uniform vec2 rates;
uniform vec4 stroke;
uniform float reach;
out vec4 o;
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy), last = size - 1;
  vec2 c = texelFetch(now, p, 0).rg;
  vec2 around = texelFetch(now, ivec2(p.x == last.x ? 0 : p.x + 1, p.y), 0).rg
              + texelFetch(now, ivec2(p.x == 0 ? last.x : p.x - 1, p.y), 0).rg
              + texelFetch(now, ivec2(p.x, p.y == last.y ? 0 : p.y + 1), 0).rg
              + texelFetch(now, ivec2(p.x, p.y == 0 ? last.y : p.y - 1), 0).rg;
  vec2 spread = around - 4.0 * c;
  float eaten = c.r * c.g * c.g;
  c += vec2(0.16 * spread.r - eaten + rates.x * (1.0 - c.r), 0.08 * spread.g + eaten - (rates.x + rates.y) * c.g);
  if (reach > 0.0) { /* somebody drops some in, along a stroke */
    vec2 a = gl_FragCoord.xy - stroke.xy, b = stroke.zw - stroke.xy;
    float d = length(a - b * clamp(dot(a, b) / max(dot(b, b), 1e-6), 0.0, 1.0));
    if (d < reach) c = vec2(0.5, 0.25 + 0.05 * sin(gl_FragCoord.x * 1.7) * sin(gl_FragCoord.y * 2.3));
  }
  o = vec4(c, 0.0, 0.0);
}`;

const LOOK = SMOOTHLY + `
uniform sampler2D soft, colours;
uniform vec2 cell;
out vec4 o;
void main() {
  float v = smoothly(soft, uv).r;
  float right = smoothly(soft, uv + vec2(cell.x, 0.0)).r, up = smoothly(soft, uv + vec2(0.0, cell.y)).r;
  /* a little light from the upper left, as if the pattern stood out from the page */
  float side = clamp(((v - right) + (up - v)) * -5.0, -0.5, 0.5);
  float b = clamp(v / 0.4, 0.0, 1.0);
  o = vec4(texture(colours, vec2(b, 0.5)).rgb * (1.0 + side), 1.0);
}`;

/** The second substance alone, on a sheet that can be enlarged smoothly. */
const COPY = `
uniform sampler2D now;
out vec4 o;
void main() { o = vec4(texelFetch(now, ivec2(gl_FragCoord.xy), 0).g); }`;

const PEEK = `
uniform sampler2D now;
uniform vec2 size;
out vec4 o;
void main() { o = texelFetch(now, ivec2(uv * size), 0); }`;

const LOOKS = 16; // the field is watched at 16 by 16 places, to see whether it has come to rest

const make: Make = (stage, settings) => {
  const gl = stage.gl();
  const [step, look, copy, peek] = [STEP, LOOK, COPY, PEEK].map((source) => new Program(gl, source));
  const colours = palette(gl, glow());
  const probe = new Probe(gl);
  const watch = new Sheet(gl, LOOKS, LOOKS, "RGBA32F");
  let field: Pair;
  let soft: Sheet;
  let [nx, ny] = [0, 0];
  let kind = settings.kind;
  let strokes: [number, number, number, number][] = []; // waiting to be dropped in
  let last: [number, number] | null = null;
  let hurry = 0;
  let fresh = true;
  let asked = 0;
  let calm = 0; // times in a row that nothing had changed
  let seen: Float32Array | null = null;
  let full = 0;

  const seed = () => {
    const random = dice(29);
    const many = Math.round((nx * ny) / 9000) + 2;
    for (let i = 0; i < many; i++) {
      const [x, y] = [nx * (0.06 + 0.88 * random()), ny * (0.08 + 0.84 * random())];
      strokes.push([x, y, x + 6 * random() - 3, y + 6 * random() - 3]);
    }
    hurry = 2600;
  };
  const fit = () => {
    field?.dispose();
    soft?.dispose();
    const cell = stage.width > 700 ? 3 : 2.4;
    [nx, ny] = [Math.round(stage.width / cell), Math.round(stage.height / cell)];
    field = new Pair(gl, nx, ny, "RG32F");
    soft = new Sheet(gl, nx, ny, "R16F");
    fresh = true;
    strokes = [];
    seed();
    wakeUp();
  };
  const wakeUp = () => {
    calm = 0;
    seen = null;
  };
  const advance = () => {
    const stroke = strokes.shift();
    const [, feed, kill] = KINDS[kind];
    step.paint(
      { now: field.now.textures[0], size: [nx, ny], rates: [feed, kill], stroke: stroke ?? [0, 0, 0, 0], reach: stroke ? 5 : 0 },
      field.next
    );
    field.swap();
  };
  const cell = (x: number, y: number): [number, number] => [(x / stage.width) * nx, ny - (y / stage.height) * ny];
  fit();

  return {
    fit,
    ready: () => hurry <= 0,
    frame(ms) {
      if (![step, look, copy, peek].every((p) => p.ready)) return true;
      if (fresh) {
        for (const sheet of [field.now, field.next]) {
          gl.bindFramebuffer(gl.FRAMEBUFFER, sheet.frame);
          gl.clearBufferfv(gl.COLOR, 0, [1, 0, 0, 0]);
        }
        fresh = false;
      }
      let steps = Math.round(Math.min(ms, 34) * 1.6);
      if (hurry > 0) {
        steps = 90;
        hurry -= steps;
      }
      for (let i = 0; i < steps; i++) advance();

      asked += ms;
      if (asked > 400) {
        asked = 0;
        peek.paint({ now: field.now.textures[0], size: [nx, ny] }, watch);
        probe.ask(watch, 0, 0, 0, LOOKS, LOOKS);
      }
      for (let got = probe.answer(); got; got = probe.answer()) {
        const { values } = got;
        let most = 0;
        full = 0;
        for (let i = 1; i < values.length; i += 4) {
          if (seen) most = Math.max(most, Math.abs(values[i] - seen[i]));
          if (values[i] > 0.12) full++;
        }
        calm = seen && most < 0.0012 ? calm + 1 : 0;
        seen = values;
      }

      copy.paint({ now: field.now.textures[0] }, soft);
      look.paint({ soft: soft.textures[0], colours, cell: [1 / nx, 1 / ny] }, null);
      return calm < 4 || strokes.length > 0;
    },
    set(_, value) {
      kind = value;
      wakeUp();
      // Where nothing is left there is nothing to change: drop some in.
      if (!full && !strokes.length) seed();
    },
    act() {
      strokes = [];
      fresh = true;
      hurry = 0;
      full = 0;
      wakeUp();
    },
    press(x, y) {
      last = cell(x, y);
      strokes.push([...last, last[0] + 0.5, last[1]]);
      wakeUp();
    },
    drag(x, y) {
      const to = cell(x, y);
      if (last && Math.hypot(to[0] - last[0], to[1] - last[1]) < 1) return;
      strokes.push([...(last ?? to), ...to]);
      last = to;
      wakeUp();
    },
    release() {
      last = null;
    },
    hand: () => ({ at: [stage.width / 2, stage.height / 2], keys: "point" }),
    read: () => [
      { value: KINDS[kind][1].toFixed(4), label: "Fed in per step" },
      { value: KINDS[kind][2].toFixed(4), label: "Taken away per step" },
    ],
    dispose() {
      [field, soft, watch, probe, step, look, copy, peek].forEach((thing) => thing.dispose());
      gl.deleteTexture(colours);
    },
  };
};

export default make;
