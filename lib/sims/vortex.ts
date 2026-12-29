/**
 * Air streaming past a body, ported from github.com/Wei-Chen-7/lattice-boltzmann:
 * nine populations of particles on a square lattice (D2Q9) that hop, meet and
 * relax towards equilibrium, here in the regularized form, which stays calm where
 * the air is squeezed. The body turns them back the way they came, the left edge
 * blows, the right edge lets go, and up and down the air wraps round.
 *
 * Each population is kept as its distance from the weight it has in still air,
 * which leaves the most room for small differences in 32-bit fractions.
 */

import { clamp, type Make } from "./engine";
import { Pair, Probe, Program, SMOOTHLY, Sheet, palette } from "./gl";
import { signed } from "./ramp";

const CELL = 2.9; // CSS pixels to a cell of the lattice
const WIND = 0.1; // speed of the air, in cells per step
const PACE = 7.4; // steps per second for each unit of the Reynolds number: the harder it blows, the faster it goes
const MOST = 40; // steps in one frame
const FINE = 3; // how much finer than the lattice the body is drawn for the eye
const RIM = 1 / CELL; // the line around it, in cells: one pixel, or two under the hand

export const [ROUND, SQUARE, WING, DRAWN] = [0, 1, 2, 3];

const STEP = `
uniform sampler2D f0, f1, f2, body, before;
uniform ivec2 size;
uniform float rate, wind;
uniform vec2 push;
layout(location = 0) out vec4 a;
layout(location = 1) out vec4 b;
layout(location = 2) out vec4 c;

const float R = 4.0 / 9.0, S = 1.0 / 9.0, D = 1.0 / 36.0;

/* What a population of weight w holds at rest with itself, if the density is 1 + r and it moves with cu. */
float settled(float w, float r, float cu, float uu) {
  return w * (r + (1.0 + r) * (3.0 * cu + 4.5 * cu * cu - 1.5 * uu));
}

void main() {
  ivec2 p = ivec2(gl_FragCoord.xy);
  int e = min(p.x + 1, size.x - 1), w = max(p.x - 1, 0);
  int n = (p.y + 1) % size.y, s = (p.y + size.y - 1) % size.y;

  /* everything that arrives here in this step */
  float h0 = texelFetch(f0, p, 0).r;
  float h1 = texelFetch(f0, ivec2(w, p.y), 0).g;
  float h2 = texelFetch(f0, ivec2(p.x, s), 0).b;
  float h3 = texelFetch(f0, ivec2(e, p.y), 0).a;
  float h4 = texelFetch(f1, ivec2(p.x, n), 0).r;
  float h5 = texelFetch(f1, ivec2(w, s), 0).g;
  float h6 = texelFetch(f1, ivec2(e, s), 0).b;
  float h7 = texelFetch(f1, ivec2(e, n), 0).a;
  float h8 = texelFetch(f2, ivec2(w, n), 0).r;

  if (texelFetch(body, p, 0).r > 0.5) { /* turned back, with the push of a body that moves */
    float x = 6.0 * S * push.x, y = 6.0 * S * push.y;
    float up = 6.0 * D * (push.x + push.y), down = 6.0 * D * (push.x - push.y);
    a = vec4(h0, h3 + x, h4 + y, h1 - x);
    b = vec4(h2 - y, h7 + up, h8 - down, h5 - up);
    c = vec4(h6 + down, 0.0, push);
    return;
  }

  float r;
  vec2 u;
  bool fresh = texelFetch(before, p, 0).r > 0.5; /* the body has just left this cell */
  if (p.x == 0) {
    /* like a fan, it blows less hard when the air piles up in front of a body that leaves it little room */
    vec4 last = texelFetch(f2, p, 0);
    float pile = last.g - texelFetch(f2, ivec2(size.x - 1, p.y), 0).g;
    float blow = wind * (1.0 + 0.01 * sin(6.2831853 * float(p.y) / float(size.y)));
    u = vec2(mix(last.b, blow * clamp(1.6 - 20.0 * pile, 0.0, 1.0), 0.02), 0.0);
    r = (1.0 + h0 + h2 + h4 + 2.0 * (h3 + h6 + h7)) / (1.0 - u.x) - 1.0;
    h1 = h3 + 6.0 * S * (1.0 + r) * u.x;
    h5 = h7 + 6.0 * D * (1.0 + r) * u.x;
    h8 = h6 + 6.0 * D * (1.0 + r) * u.x;
  } else {
    r = h0 + h1 + h2 + h3 + h4 + h5 + h6 + h7 + h8;
    u = vec2(h1 - h3 + h5 - h6 - h7 + h8, h2 - h4 + h5 + h6 - h7 - h8) / (1.0 + r);
  }
  bool lost = !(abs(r) < 0.5 && dot(u, u) < 0.12); /* too rough for the lattice: start this cell again */
  if (fresh || lost) {
    r = 0.0;
    u = fresh ? push : vec2(wind, 0.0);
  }
  float uu = dot(u, u);
  float q0 = settled(R, r, 0.0, uu);
  float q1 = settled(S, r, u.x, uu), q3 = settled(S, r, -u.x, uu);
  float q2 = settled(S, r, u.y, uu), q4 = settled(S, r, -u.y, uu);
  float q5 = settled(D, r, u.x + u.y, uu), q7 = settled(D, r, -u.x - u.y, uu);
  float q8 = settled(D, r, u.x - u.y, uu), q6 = settled(D, r, u.y - u.x, uu);
  a = vec4(q0, q1, q2, q3);
  b = vec4(q4, q5, q6, q7);
  c = vec4(q8, r, u);
  if (fresh || lost) return;

  /* What is out of balance fades. Of it only the stress is passed on: the rest is noise of the lattice. */
  vec4 even = vec4(h1 - q1 + h3 - q3, h2 - q2 + h4 - q4, h5 - q5 + h7 - q7, h6 - q6 + h8 - q8);
  float xx = even.x + even.z + even.w, yy = even.y + even.z + even.w, xy = even.z - even.w;
  float keep = 1.0 - rate, both = xx + yy;
  float along = keep * (xx / 3.0 - yy / 6.0), across = keep * (yy / 3.0 - xx / 6.0);
  float rising = keep * (both / 12.0 + xy / 4.0), falling = keep * (both / 12.0 - xy / 4.0);
  a += vec4(-keep * both / 1.5, along, across, along);
  b += vec4(across, rising, falling, rising);
  c.x += falling;
}`;

/** Air that moves with the wind everywhere, and behind the body a little to one side: the wake begins to swing at once. */
const START = `
uniform float wind, reach;
uniform vec2 from;
layout(location = 0) out vec4 a;
layout(location = 1) out vec4 b;
layout(location = 2) out vec4 c;
void main() {
  vec2 d = (gl_FragCoord.xy - from) / reach - vec2(3.0, 0.0);
  vec2 u = wind * vec2(1.0, 0.5 * exp(-0.12 * dot(d, d)));
  float uu = dot(u, u);
  vec4 cu = vec4(u.x, u.y, u.x + u.y, u.x - u.y);
  vec4 even = 4.5 * cu * cu - 1.5 * uu, odd = 3.0 * cu;
  vec4 p = even + odd, m = even - odd;
  a = vec4(-1.5 * uu * 4.0 / 9.0, p.x / 9.0, p.y / 9.0, m.x / 9.0);
  b = vec4(m.y / 9.0, p.z / 36.0, m.w / 36.0, m.z / 36.0);
  c = vec4(p.w / 36.0, 0.0, u);
}`;

/** How fast the air turns at each cell. */
const CURL = `
uniform sampler2D f2, body;
uniform ivec2 size;
uniform float gain;
out vec4 o;
vec2 at(int x, int y) {
  return texelFetch(f2, ivec2(clamp(x, 0, size.x - 1), (y + size.y) % size.y), 0).ba;
}
float turning(ivec2 p) {
  return at(p.x + 1, p.y).y - at(p.x - 1, p.y).y - at(p.x, p.y + 1).x + at(p.x, p.y - 1).x;
}
bool within(ivec2 p) {
  return texelFetch(body, clamp(p, ivec2(0), size - 1), 0).r > 0.5;
}
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy);
  float w = 0.0, n = 0.0;
  for (int j = -1; j <= 1; j++)
    for (int i = -1; i <= 1; i++) {
      ivec2 q = p + ivec2(i, j);
      if (!within(q)) {
        w += turning(q);
        n += 1.0;
      }
    }
  /* Along the body, where the lattice has steps, the mean of the air around is taken, also a cell deep inside. */
  o = vec4(0.5 * gain * (n > 8.5 ? turning(p) : w / max(n, 1.0)));
}`;

const LOOK = SMOOTHLY + `
uniform sampler2D curl, body, colours;
uniform vec2 shift;
uniform float held, sharp;
out vec4 o;
void main() {
  /* where the air comes in, the edge itself makes a little swirl when the body is moved: it is left out */
  float w = smoothly(curl, uv).r * smoothstep(0.004, 0.05, uv.x);
  float ripple = mix(0.1, 0.03, smoothstep(0.02, 0.22, uv.x));
  /* the weak vortices downstream are lifted */
  w = sign(w) * pow(max(abs(w) - ripple, 0.0), 0.72);
  vec3 colour = texture(colours, vec2(0.5 + 0.5 * w, 0.5)).rgb;
  /* the body, and a line that keeps it apart from the air and lights up under the hand */
  vec3 inside = clamp((texture(body, uv - shift).rgb - 0.5) * sharp + 0.5, 0.0, 1.0);
  vec3 line = mix(texture(colours, vec2(0.5)).rgb, vec3(1.0, 0.353, 0.122), held);
  colour = mix(colour, line, mix(inside.g, inside.b, held));
  o = vec4(mix(colour, vec3(0.961, 0.961, 0.969), inside.r), 1.0);
}`;

const make: Make = (stage, settings) => {
  const gl = stage.gl();
  const [start, step, curl, look] = [START, STEP, CURL, LOOK].map((source) => new Program(gl, source));
  const colours = palette(gl, signed());
  const probe = new Probe(gl);
  const drawing = document.createElement("canvas"); // the body as the air feels it, one pixel to a cell
  const pen = drawing.getContext("2d", { willReadFrequently: true })!;
  const masks = [gl.createTexture()!, gl.createTexture()!]; // now, and before the last move
  const likeness = document.createElement("canvas"); // the body as the eye sees it
  const brush = likeness.getContext("2d")!;
  const seen = gl.createTexture()!;
  let air: Pair;
  let turning: Sheet;
  let [nx, ny, radius] = [0, 0, 0];

  let shape = settings.shape;
  let force = settings.wind;
  let [x, y] = [0, 0]; // the middle of the body, in cells from the top left corner
  let [goalX, goalY] = [0, 0];
  let push: [number, number] = [0, 0];
  let strokes: [number, number][][] = [];
  let height = 1; // of the body, across the wind
  let moved = 0; // frames in which the body has just moved
  let held = false;
  let over = false;
  let lit = 0;
  let owed = 0; // steps not yet taken
  let blow = false; // the air is still, and has to be set going
  let hurry = 0; // steps to take quickly, so that the wake is there from the start
  let clock = 0; // steps taken
  let wake: { at: number; v: number }[] = []; // how the air swings behind the body

  /** Draws the body, its middle at mx, my in cells, and wider by a rim all round. */
  const draw = (pen: CanvasRenderingContext2D, mx: number, my: number, colour: string, rim = 0) => {
    pen.fillStyle = pen.strokeStyle = colour;
    pen.lineCap = pen.lineJoin = "round";
    if (shape === DRAWN) {
      pen.lineWidth = Math.max(5, radius * 0.5) + 2 * rim;
      for (const line of strokes) {
        pen.beginPath();
        line.forEach(([a, b]) => pen.lineTo(a, b));
        if (line.length === 1) pen.lineTo(line[0][0] + 0.01, line[0][1]);
        pen.stroke();
      }
      return;
    }
    pen.save();
    pen.translate(mx, my);
    pen.beginPath();
    if (shape === ROUND) pen.arc(0, 0, radius, 0, 2 * Math.PI);
    else if (shape === SQUARE) pen.rect(-0.9 * radius, -0.9 * radius, 1.8 * radius, 1.8 * radius);
    else {
      // A symmetric wing section, a fifth as thick as it is long, tilted into the wind.
      const long = 4.6 * radius;
      pen.rotate(0.24);
      for (const side of [1, -1])
        for (let i = 0; i <= 24; i++) {
          const t = side > 0 ? (i / 24) ** 2 : (1 - i / 24) ** 2;
          const thick = 0.594 * Math.sqrt(t) - 0.252 * t - 0.7032 * t ** 2 + 0.5686 * t ** 3 - 0.2072 * t ** 4;
          pen.lineTo((t - 0.4) * long, side * thick * 0.21 * long * 0.833);
        }
      pen.closePath();
    }
    pen.fill();
    pen.lineWidth = 2 * rim;
    if (rim) pen.stroke();
    pen.restore();
  };

  const load = (texture: WebGLTexture, canvas: HTMLCanvasElement, kind: "R8" | "RGBA8") => {
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl[kind], kind === "R8" ? gl.RED : gl.RGBA, gl.UNSIGNED_BYTE, canvas);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, side, gl.CLAMP_TO_EDGE);
    for (const how of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, how, gl.LINEAR);
  };

  /** Puts the body among the cells: each is in it or not. */
  const place = () => {
    pen.fillStyle = "#000";
    pen.fillRect(0, 0, nx, ny);
    draw(pen, x, y, "#fff");
    const dots = pen.getImageData(0, 0, nx, ny).data;
    let [top, bottom] = [ny, -1];
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++)
        if (dots[4 * (j * nx + i)] > 127) {
          top = Math.min(top, j);
          bottom = j;
          break;
        }
    height = Math.max(0, bottom - top + 1);
    masks.reverse();
    load(masks[0], drawing, "R8");
    moved = 2;
    wake = [];
  };

  /** A new body. Its likeness is drawn once, in the middle, and only shifted as it moves: red is the body, green and blue reach further. */
  const outline = () => {
    place();
    brush.setTransform(likeness.width / nx, 0, 0, likeness.height / ny, 0, 0);
    brush.fillStyle = "#000";
    brush.fillRect(0, 0, nx, ny);
    draw(brush, nx / 2, ny / 2, "#00f", 2 * RIM);
    draw(brush, nx / 2, ny / 2, "#0ff", RIM);
    draw(brush, nx / 2, ny / 2, "#fff");
    load(seen, likeness, "RGBA8");
  };

  /** Viscosity, in lattice units, for the wind there is now. */
  const rate = () => 1 / (0.5 + (3 * WIND * 2 * radius) / Math.max(force, 4));

  const advance = () => {
    const now = air.now.textures;
    step.paint(
      {
        f0: now[0], f1: now[1], f2: now[2], body: masks[0], before: moved === 2 ? masks[1] : masks[0],
        size: [nx, ny], rate: rate(), wind: WIND, push,
      },
      air.next
    );
    if (moved === 2) moved = 1;
    air.swap();
    clock++;
  };

  const fit = () => {
    air?.dispose();
    turning?.dispose();
    probe.forget();
    ny = Math.round(stage.height / CELL);
    nx = Math.round(stage.width / CELL);
    radius = 0.067 * Math.min(ny, 1.25 * nx);
    air = new Pair(gl, nx, ny, "RGBA32F", 3);
    turning = new Sheet(gl, nx, ny, "R16F", 1, "stop");
    [drawing.width, drawing.height] = [nx, ny];
    const fine = Math.min(FINE, 4096 / Math.max(nx, ny));
    [likeness.width, likeness.height] = [Math.floor(nx * fine), Math.floor(ny * fine)];
    [goalX, goalY] = [x, y] = [Math.round(nx * (nx > ny ? 0.2 : 0.26)), Math.round(ny * 0.5)];
    strokes = [];
    push = [0, 0];
    place(); // so that both masks have a size
    outline();
    blow = true;
    hurry = 2600;
    owed = 0;
  };
  /** The swing of the air behind the body, timed by when it passes its middle. */
  const strouhal = (): string => {
    const swing = height / (0.2 * WIND); // steps that one takes, more or less
    const last = wake[wake.length - 1]?.at ?? 0;
    if (force < 1 || !wake.length || last - wake[0].at < 1.25 * swing) return "–";
    const recent = wake.filter((w) => w.at > last - 4 * swing);
    const mean = recent.reduce((s, w) => s + w.v, 0) / recent.length;
    if (recent.every((w) => Math.abs(w.v - mean) < 0.05 * WIND)) return "steady";
    const passes: number[] = [];
    for (let i = 1; i < recent.length; i++) {
      const [p, q] = [recent[i - 1], recent[i]];
      if (p.v < mean !== q.v < mean) passes.push(p.at + ((q.at - p.at) * (mean - p.v)) / (q.v - p.v));
    }
    // From one pass to the next but one is a whole swing, there and back. All must take about as long.
    const swings = passes.slice(2).map((at, i) => at - passes[i]);
    if (!swings.length || Math.max(...swings) > 1.35 * Math.min(...swings)) return "–";
    const even = swings.slice(swings.length % 2 && swings.length > 1 ? 1 : 0); // as many from above as from below
    return ((height * even.length) / (even.reduce((s, v) => s + v, 0) * WIND)).toFixed(2);
  };

  const cell = (px: number, py: number): [number, number] => [(px / stage.width) * nx, (py / stage.height) * ny];

  fit();

  return {
    fit,
    frame(ms) {
      if (![start, step, curl, look].every((p) => p.ready)) return true;
      if (blow) start.paint({ wind: WIND, from: [x, ny - y], reach: radius }, air.now);
      blow = false;

      // The body follows the finger, as fast as the air can make way.
      const [dx, dy] = [goalX - x, goalY - y];
      const far = Math.hypot(dx, dy);
      if (shape !== DRAWN && far > 0.05) {
        const go = Math.min(1, 0.4 + 0.5 / far, 7 / far);
        [x, y] = [x + dx * go, y + dy * go];
        const steps = Math.max(1, Math.min(MOST, (force * PACE * ms) / 1000));
        const speed = Math.min(0.12, (far * go) / steps) / (far * go);
        push = [dx * go * speed, -dy * go * speed];
        place();
      } else if (push[0] || push[1]) push = [0, 0];

      const pace = Math.max(force, held ? 40 : 0); // even without wind, a moving hand stirs the air
      owed += (pace * PACE * ms) / 1000;
      let steps = Math.min(MOST, Math.floor(owed));
      owed = Math.min(1, owed - steps);
      if (hurry > 0) {
        const extra = Math.min(hurry, 60);
        hurry -= extra;
        steps += extra;
      }
      for (let i = 0; i < steps; i++) advance();

      if (steps > 0 && shape !== DRAWN) {
        const [px, py] = [Math.round(x + 6 * radius), Math.round(ny - y)];
        if (px < nx - 2) probe.ask(air.now, 2, px, clamp(py, 0, ny - 1), 1, 1, clock);
      }
      for (let got = probe.answer(); got; got = probe.answer()) {
        if (!Number.isFinite(got.values[3])) fit(); // the air has torn; begin again
        else if (!hurry) wake.push({ at: got.tag, v: got.values[3] });
        if (wake.length > 4000) wake = wake.slice(-2000);
      }

      lit += ((held || over ? 1 : 0) - lit) * Math.min(1, ms / 90);
      curl.paint({ f2: air.now.textures[2], body: masks[0], size: [nx, ny], gain: (0.3 * radius) / WIND }, turning);
      const shift = shape === DRAWN ? [0, 0] : [x / nx - 0.5, 0.5 - y / ny];
      const sharp = Math.max(1, gl.drawingBufferWidth / likeness.width); // pixels of the screen to a dot of the likeness
      look.paint({ curl: turning.textures[0], body: seen, colours, shift, sharp, held: lit }, null);
      return force > 0 || held || hurry > 0 || lit > 0.01 || far > 0.05;
    },
    set(name, value) {
      if (name === "wind") force = value;
      else if (value !== shape) {
        shape = value;
        strokes = [];
        [goalX, goalY] = [x, y];
        outline();
      }
      wake = [];
    },
    act() {
      strokes = [];
      outline();
    },
    press(px, py) {
      held = true;
      if (shape === DRAWN) {
        strokes.push([cell(px, py)]);
        outline();
      } else this.drag(px, py);
    },
    drag(px, py) {
      const at = cell(px, py);
      if (shape === DRAWN) {
        strokes[strokes.length - 1]?.push(at);
        outline();
      } else {
        const room = (shape === WING ? 2.4 : 1.2) * radius;
        goalX = clamp(at[0], room + 3, nx - room - 3);
        goalY = clamp(at[1], radius, ny - radius);
      }
    },
    release() {
      held = false;
    },
    hover(at) {
      over = !!at && this.grabs!(...at);
    },
    grabs(px, py) {
      const [a, b] = cell(px, py);
      return shape !== DRAWN && Math.hypot(a - x, b - y) < (shape === WING ? 2.6 : 1.7) * radius;
    },
    takesStrokes: () => shape === DRAWN,
    ready: () => hurry <= 0,
    hand: () => ({ at: [(x / nx) * stage.width, (y / ny) * stage.height], keys: "drag" }),
    read: () => [
      { value: force < 1 ? "0" : String(Math.round(force)), label: "Reynolds number" },
      { value: strouhal(), label: "Strouhal number" },
    ],
    dispose() {
      [air, turning, probe, start, step, curl, look].forEach((thing) => thing.dispose());
      [...masks, seen, colours].forEach((t) => gl.deleteTexture(t));
    },
  };
};

export default make;
