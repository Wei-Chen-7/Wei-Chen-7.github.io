/**
 * A Whitted ray tracer, ported from github.com/Wei-Chen-7/raytracer to the
 * graphics card: matte shading with highlights, hard shadows, mirrors, and glass
 * that splits a ray in two. Every picture is traced afresh; while nothing moves,
 * more rays are averaged in until the edges are smooth.
 */

import { clamp, ease, type Make } from "./engine";
import { Pair, Program } from "./gl";

type Vec = [number, number, number];
type Ball = { x: number; z: number; r: number };

export const TRACE = `
const int BALLS = 4;
uniform vec4 balls[BALLS]; /* centre and radius: ember, the one that changes, steel, white */
uniform vec3 eye, ahead, right, above, lamp;
uniform vec2 size, shift;
uniform int bounces, middle;
uniform sampler2D sofar;
uniform float share;
out vec4 o;

struct Matter { vec3 colour; float ambient, diffuse, specular, shine, mirror, clear; };
struct Ray { vec3 from, way, weight; int left; };

Matter matter(int i) {
  if (i == 0) return Matter(vec3(1.0, 0.27, 0.06), 0.07, 1.0, 0.35, 48.0, 0.0, 0.0);
  if (i == 2) return Matter(vec3(0.2, 0.2, 0.215), 0.05, 0.9, 0.6, 90.0, 0.12, 0.0);
  if (i == 3) return Matter(vec3(0.97, 0.97, 0.98), 0.07, 1.0, 0.4, 96.0, 0.12, 0.0);
  if (middle == 1) return Matter(vec3(0.98, 0.99, 0.99), 0.0, 0.02, 0.5, 300.0, 0.0, 0.95);
  if (middle == 2) return Matter(vec3(0.6, 0.6, 0.62), 0.07, 0.95, 0.2, 24.0, 0.0, 0.0);
  return Matter(vec3(0.97, 0.97, 0.98), 0.02, 0.06, 0.6, 256.0, 0.88, 0.0);
}

float hit(vec4 ball, vec3 from, vec3 way) {
  vec3 oc = from - ball.xyz;
  float b = dot(oc, way), c = dot(oc, oc) - ball.w * ball.w, disc = b * b - c;
  if (disc < 0.0) return 1e9;
  float near = -b - sqrt(disc), far = -b + sqrt(disc);
  return near > 1e-4 ? near : far > 1e-4 ? far : 1e9;
}

/* How much of a light gets through to a point. Glass lets most of it by. */
float lit(vec3 from, vec3 way, float far) {
  float passed = 1.0;
  for (int i = 0; i < BALLS; i++)
    if (hit(balls[i], from, way) < far) passed *= i == 1 && middle == 1 ? 0.95 : 0.0;
  return passed;
}

/* Black overhead, as the page is, and a little light along the horizon. */
const vec3 HAZE = vec3(0.115, 0.115, 0.125);
vec3 sky(vec3 way) {
  return HAZE * exp(-9.0 * max(way.y, 0.0));
}

/* The chequered floor, averaged over the patch that one ray stands for. */
vec3 floorColour(vec2 p, float wide) {
  p /= 1.1;
  float w = max(wide / 1.1, 1e-3);
  vec2 i = 2.0 * (abs(fract((p - 0.5 * w) * 0.5) - 0.5) - abs(fract((p + 0.5 * w) * 0.5) - 0.5)) / w;
  return mix(vec3(0.86, 0.86, 0.88), vec3(0.045, 0.045, 0.05), 0.5 - 0.5 * i.x * i.y);
}

vec3 trace(vec3 from, vec3 way, float spread) {
  Ray waiting[10];
  waiting[0] = Ray(from, way, vec3(1.0), bounces);
  int count = 1;
  vec3 sum = vec3(0.0);
  for (int guard = 0; guard < 64 && count > 0; guard++) {
    Ray ray = waiting[--count];
    float t = 1e9;
    int which = -2;
    if (ray.way.y < -1e-5) {
      t = -ray.from.y / ray.way.y;
      which = t > 1e-4 ? -1 : -2;
      if (which == -2) t = 1e9;
    }
    for (int i = 0; i < BALLS; i++) {
      float h = hit(balls[i], ray.from, ray.way);
      if (h < t) { t = h; which = i; }
    }
    if (which == -2) { sum += ray.weight * sky(ray.way); continue; }

    vec3 p = ray.from + t * ray.way;
    vec3 n = which < 0 ? vec3(0.0, 1.0, 0.0) : (p - balls[which].xyz) / balls[which].w;
    Matter m;
    if (which < 0) m = Matter(floorColour(p.xz, spread * t / max(-ray.way.y, 0.02)), 0.04, 0.95, 0.1, 16.0, 0.1, 0.0);
    else m = matter(which);
    bool entering = dot(ray.way, n) < 0.0;
    if (!entering) n = -n;

    vec3 soft = vec3(0.0), glint = vec3(0.0);
    vec3 off = p + n * 1e-3;
    for (int l = 0; l < 2; l++) {
      vec3 to = (l == 0 ? lamp : vec3(-7.0, 4.0, -2.0)) - p;
      float far = length(to);
      to /= far;
      vec3 light = (l == 0 ? vec3(1.0) : 0.2 * vec3(0.95, 0.97, 1.0)) * lit(off, to, far);
      soft += max(dot(n, to), 0.0) * light;
      glint += pow(max(dot(n, normalize(to - ray.way)), 0.0), m.shine) * light;
    }
    soft = m.colour * (m.ambient + m.diffuse * soft);
    glint *= m.specular;

    if (ray.left > 0 && m.clear > 0.0) {
      float n1 = entering ? 1.0 : 1.5, n2 = entering ? 1.5 : 1.0, eta = n1 / n2;
      float cosine = clamp(-dot(ray.way, n), 0.0, 1.0), sine2 = eta * eta * (1.0 - cosine * cosine);
      float r0 = 0.04; /* ((1 - 1.5) / (1 + 1.5)) squared */
      float bent = sqrt(clamp(1.0 - sine2, 0.0, 1.0));
      float back = sine2 > 1.0 ? 1.0 : r0 + (1.0 - r0) * pow(1.0 - (entering ? cosine : bent), 5.0);
      sum += ray.weight * ((1.0 - m.clear) * soft + glint);
      vec3 w = ray.weight * m.clear;
      if (max(w.r, max(w.g, w.b)) * back > 0.004 && count < 10)
        waiting[count++] = Ray(off, reflect(ray.way, n), w * back, ray.left - 1);
      if (sine2 <= 1.0 && count < 10)
        waiting[count++] = Ray(p - n * 1e-3, normalize(eta * ray.way + (eta * cosine - bent) * n), w * (1.0 - back) * m.colour, ray.left - 1);
    } else if (ray.left > 0 && m.mirror > 0.0) {
      sum += ray.weight * ((1.0 - m.mirror) * soft + glint);
      vec3 w = ray.weight * m.mirror * m.colour;
      if (max(w.r, max(w.g, w.b)) > 0.004) waiting[count++] = Ray(off, reflect(ray.way, n), w, ray.left - 1);
    } else sum += ray.weight * (soft + glint);
  }
  return clamp(sum, 0.0, 1.0);
}

void main() {
  vec2 at = (gl_FragCoord.xy + shift) / size * 2.0 - 1.0;
  vec3 colour = trace(eye, normalize(ahead + at.x * right + at.y * above), 2.0 * length(above) / size.y);
  o = vec4(mix(texelFetch(sofar, ivec2(gl_FragCoord.xy), 0).rgb, colour, share), 1.0);
}`;

const LOOK = `
uniform sampler2D sofar;
out vec4 o;
void main() { o = vec4(texture(sofar, uv).rgb, 1.0); }`;

const BEST = 24; // rays for each point of the finished picture
const CENTRE: Vec = [0.1, 0.72, -5.9];
export const PLACES: Ball[] = [
  { x: -2.1, z: -6, r: 1 },
  { x: 0.6, z: -7.2, r: 1 },
  { x: 2.6, z: -5.2, r: 0.7 },
  { x: -0.6, z: -4.4, r: 0.4 },
];

const minus = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (a: Vec): Vec => a.map((v) => v / Math.hypot(...a)) as Vec;
const cross = (a: Vec, b: Vec): Vec => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** A pinhole camera at a distance from the centre of the scene, like camera.py. */
export function camera(turn: number, rise: number, away: number, aspect: number, opening: number) {
  const eye: Vec = [
    CENTRE[0] + away * Math.sin(turn) * Math.cos(rise),
    CENTRE[1] + away * Math.sin(rise),
    CENTRE[2] + away * Math.cos(turn) * Math.cos(rise),
  ];
  const ahead = unit(minus(CENTRE, eye));
  const half = Math.tan(opening / 2);
  const side = unit(cross(ahead, [0, 1, 0]));
  return {
    eye,
    ahead,
    right: side.map((v) => v * half * aspect) as Vec,
    above: cross(side, ahead).map((v) => v * half) as Vec,
  };
}

const make: Make = (stage, settings) => {
  const gl = stage.gl();
  const [draw, look] = [TRACE, LOOK].map((source) => new Program(gl, source));
  const balls = PLACES.map((b) => ({ ...b }));
  let { bounces, middle, lamp } = settings;
  let picture: Pair;
  let fineness = 1; // rays across a CSS pixel while things move
  let count = 0; // rays averaged for each point so far
  let [turn, rise] = [0, 0.13];
  let [turnTo, riseTo] = [turn, rise];
  let held: { ball: number; dx: number; dz: number } | { x: number; y: number; turn: number; rise: number } | null = null;

  const wide = () => stage.width / stage.height;
  const view = () => {
    const narrow = wide() < 1.3;
    return camera(turn, rise, narrow ? 9.4 : 8.2, wide(), narrow ? 0.86 : 0.62);
  };
  const rayAt = (x: number, y: number): { eye: Vec; way: Vec } => {
    const { eye, ahead, right, above } = view();
    const [a, b] = [(2 * x) / stage.width - 1, 1 - (2 * y) / stage.height];
    return { eye, way: unit(ahead.map((v, i) => v + a * right[i] + b * above[i]) as Vec) };
  };
  /** The ball under a place on the stage, -1 for none. */
  const ballAt = (x: number, y: number): number => {
    const { eye, way } = rayAt(x, y);
    let [best, near] = [-1, Infinity];
    balls.forEach(({ x: bx, z, r }, i) => {
      const from = minus(eye, [bx, r, z]);
      const b = dot(from, way);
      const disc = b * b - dot(from, from) + (r * 1.12) ** 2;
      if (disc >= 0 && -b - Math.sqrt(disc) < near) [best, near] = [i, -b - Math.sqrt(disc)];
    });
    return best;
  };
  /** Where the line of sight meets the level of a ball's middle. */
  const level = (x: number, y: number, height: number): [number, number] => {
    const { eye, way } = rayAt(x, y);
    const down = Math.min(way[1], -0.035);
    const t = (height - eye[1]) / down;
    return [eye[0] + t * way[0], eye[2] + t * way[2]];
  };
  /** Balls that touch roll out of the way of the one that is pushed. */
  const shove = (first: number) => {
    const queue = [first];
    for (let guard = 0; queue.length && guard < 12; guard++) {
      const a = queue.shift()!;
      balls.forEach((b, i) => {
        if (i === a || i === first) return;
        const p = balls[a];
        const [dx, dz] = [b.x - p.x, b.z - p.z];
        const [far, room] = [Math.hypot(dx, dz) || 1e-6, 2 * Math.sqrt(p.r * b.r) + 0.01];
        if (far >= room) return;
        b.x = p.x + (dx / far) * room;
        b.z = p.z + (dz / far) * room;
        queue.push(i);
      });
    }
  };

  const fit = () => {
    picture?.dispose();
    const scale = (count ? 1 : fineness) * stage.ratio;
    picture = new Pair(gl, Math.round(stage.width * scale), Math.round(stage.height * scale), "RGBA16F", 1, "stop");
    count = 0;
  };
  fit();
  let late = 0;

  return {
    fit,
    ends: () => true,
    frame(ms) {
      if (!draw.ready || !look.ready) return true;
      const [dt, dr] = [turnTo - turn, riseTo - rise];
      const moving = Math.abs(dt) + Math.abs(dr) > 0.0004;
      if (moving) {
        const go = stage.calm ? 1 : ease(ms, 70);
        turn += dt * go;
        rise += dr * go;
        count = 0;
      }
      // A slow graphics card gets fewer points to work out.
      late = clamp(late + (ms > 26 ? 1 : -0.5), 0, 12);
      if (late >= 12 && fineness * stage.ratio > 0.6) {
        fineness *= 0.8;
        late = 0;
        fit();
      }
      for (let k = 0; k < (moving || held ? 1 : 2) && count < BEST; k++) {
        const { width, height } = picture.now;
        // Halton's points spread the rays evenly over each point of the picture.
        const halton = (i: number, base: number) => {
          let [f, r] = [1, 0];
          for (; i > 0; i = Math.floor(i / base)) r += (f /= base) * (i % base);
          return r;
        };
        const angle = 0.95 + lamp;
        draw.paint(
          {
            ...view(), balls: balls.flatMap(({ x, z, r }) => [x, r, z, r]), size: [width, height],
            shift: [halton(count + 1, 2) - 0.5, halton(count + 1, 3) - 0.5],
            lamp: [CENTRE[0] + 6.3 * Math.sin(angle), 7, CENTRE[2] + 6.3 * Math.cos(angle)],
            bounces, middle, sofar: picture.now.textures[0], share: 1 / (count + 1),
          },
          picture.next
        );
        picture.swap();
        count++;
      }
      look.paint({ sofar: picture.now.textures[0] }, null);
      return count < BEST || moving;
    },
    set(name, value) {
      if (name === "bounces") bounces = value;
      else if (name === "middle") middle = value;
      else lamp = value;
      count = 0;
    },
    press(x, y) {
      const ball = ballAt(x, y);
      if (ball >= 0) {
        const [a, b] = level(x, y, balls[ball].r);
        held = { ball, dx: balls[ball].x - a, dz: balls[ball].z - b };
      } else held = { x, y, turn: turnTo, rise: riseTo };
    },
    drag(x, y) {
      if (!held) return;
      if ("ball" in held) {
        const b = balls[held.ball];
        const [a, c] = level(x, y, b.r);
        const [dx, dz] = [a + held.dx - CENTRE[0], c + held.dz - CENTRE[2]];
        const far = Math.max(1, Math.hypot(dx, dz) / 5);
        b.x = CENTRE[0] + dx / far;
        b.z = CENTRE[2] + dz / far;
        shove(held.ball);
        count = 0;
      } else {
        turnTo = held.turn - ((x - held.x) / stage.width) * 3.6;
        riseTo = clamp(held.rise + ((y - held.y) / stage.height) * 1.4, 0.03, 1.2);
      }
    },
    release() {
      held = null;
    },
    grabs: (x, y) => ballAt(x, y) >= 0,
    hand: () => ({ at: [stage.width / 2, stage.height * 0.12], keys: "drag" }),
    read() {
      const rays = picture.now.width * picture.now.height * count;
      return [
        { value: `${(rays / 1e6).toFixed(1)} million`, label: "Rays sent from the eye" },
        { value: bounces ? `Up to ${bounces}` : "None", label: "Bounces followed" },
      ];
    },
    dispose() {
      [picture, draw, look].forEach((thing) => thing.dispose());
    },
  };
};

export default make;
