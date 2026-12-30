/**
 * Colour ramps for the pictures of the simulations. They share one look: black
 * ground, silver for the ordinary parts, and ember for the part to look at,
 * turning white where it is brightest, like the ring on the first screen.
 */

const [BLACK, GRAPHITE, STEEL] = ["#000000", "#2c2c30", "#6e6e75"];
export const [SILVER, WHITE, EMBER, HOT] = ["#b9b9bf", "#f5f5f7", "#ff5a1f", "#fff0e8"];

type Triple = [number, number, number];

export const rgb = (hex: string): Triple => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as Triple;

const mix = (m: number[][], v: number[]) => m.map((row) => row.reduce((s, a, i) => s + a * v[i], 0));

/* Blended in OKLab, where equal steps look equal. */
function toLab(hex: string): number[] {
  const linear = rgb(hex).map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
  const cones = mix(
    [
      [0.4122214708, 0.5363325363, 0.0514459929],
      [0.2119034982, 0.6806995451, 0.1073969566],
      [0.0883024619, 0.2817188376, 0.6299787005],
    ],
    linear
  ).map(Math.cbrt);
  return mix(
    [
      [0.2104542553, 0.793617785, -0.0040720468],
      [1.9779984951, -2.428592205, 0.4505937099],
      [0.0259040371, 0.7827717662, -0.808675766],
    ],
    cones
  );
}

function fromLab(lab: number[]): number[] {
  const cones = mix(
    [
      [1, 0.3963377774, 0.2158037573],
      [1, -0.1055613458, -0.0638541728],
      [1, -0.0894841775, -1.291485548],
    ],
    lab
  ).map((v) => v ** 3);
  return mix(
    [
      [4.0767416621, -3.3077115913, 0.2309699292],
      [-1.2684380046, 2.6097574011, -0.3413193965],
      [-0.0041960863, -0.7034186147, 1.707614701],
    ],
    cones
  )
    .map((v) => Math.min(1, Math.max(0, v)))
    .map((v) => Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055)));
}

export type Ramp = Uint8Array;

/** So many colours in a row, four bytes each, through (position, colour) stops. */
function ramp(stops: [number, string][], count = 1024): Ramp {
  const labs = stops.map(([, hex]) => toLab(hex));
  const [first, last] = [stops[0][0], stops[stops.length - 1][0]];
  const out = new Uint8Array(4 * count);
  for (let i = 0, k = 0; i < count; i++) {
    const at = first + ((last - first) * i) / (count - 1);
    while (k < stops.length - 2 && at > stops[k + 1][0]) k++;
    const t = (at - stops[k][0]) / (stops[k + 1][0] - stops[k][0]);
    out.set([...fromLab(labs[k].map((v, j) => v + t * (labs[k + 1][j] - v))), 255], 4 * i);
  }
  return out;
}

/** 0 is black and 1 is white, for a picture with nothing to single out. */
export const silver = () => ramp([[0, BLACK], [0.25, GRAPHITE], [0.52, STEEL], [0.8, SILVER], [1, WHITE]]);

/** 0 is black, then ember, then white hot. */
export const glow = () => ramp([[0, BLACK], [0.3, "#4d1807"], [0.62, EMBER], [0.86, "#ffc6a8"], [1, HOT]]);

/** Signed quantities from -1 to 1: silver one way, ember the other, black in the middle. */
export const signed = () =>
  ramp([[-1, WHITE], [-0.6, "#9d9da4"], [-0.22, "#38383d"], [0, BLACK], [0.22, "#561b08"], [0.6, EMBER], [1, HOT]]);
