/**
 * What the stage under "Simulations" gives a simulation, and what it asks of
 * one. Each file in this folder ports one of Wei's Python projects to the
 * browser; components/Lab.tsx puts it on the stage. Places are in CSS pixels
 * from the top left corner.
 */

export type Stage = {
  width: number;
  height: number;
  /** Device pixels to one CSS pixel. */
  ratio: number;
  /** The visitor has asked for less motion: arrive at a picture without showing the way. */
  calm: boolean;
  /** Computes and paints on the graphics card. Throws where a browser cannot do that with fractions. */
  gl(): WebGL2RenderingContext;
  /** A clear sheet on top, already scaled to CSS pixels. */
  ink: CanvasRenderingContext2D;
  /** The picture itself was used to turn a control: the slider under it should follow. */
  turn(name: string, value: number): void;
};

export type Settings = Record<string, number>;

/** One figure under the picture. */
export type Reading = { value: string; label: string };

export interface Engine {
  /** Moves on by so many milliseconds and draws. False once nothing is left to move. */
  frame(ms: number): boolean;
  /** The stage has a new size: begin again on it. */
  fit(): void;
  /** A control has a new value. */
  set(name: string, value: number): void;
  /** A button was pressed. */
  act?(name: string): void;

  /** Is there something worth seeing yet? */
  ready?(): boolean;
  /** Does what is going on come to an end by itself? */
  ends?(): boolean;

  /** A finger, a mouse button or the space bar goes down, moves and lets go. */
  press(x: number, y: number): void;
  drag(x: number, y: number): void;
  release(): void;
  /** The mouse passes over, and leaves (null). */
  hover?(at: [number, number] | null): void;
  /** Can what is under this place be taken hold of? */
  grabs?(x: number, y: number): boolean;
  /** Do strokes in every direction belong to the picture, so that a finger does not scroll the page? */
  takesStrokes?(): boolean;
  /** Where the arrow keys begin. They drag what is there, or with "point" move a mark that the space bar presses. */
  hand(): { at: [number, number]; keys: "drag" | "point" };

  read(): Reading[];
  dispose(): void;
}

export type Make = (stage: Stage, settings: Settings) => Engine;

export const clamp = (v: number, low: number, high: number) => Math.min(high, Math.max(low, v));

/** How far something that takes so many milliseconds to settle has come after some others. */
export const ease = (ms: number, settle: number) => 1 - Math.exp(-ms / settle);

/** The way behind something that moves: as wide as this where it is now, and running out to nothing. */
export function tail(ink: CanvasRenderingContext2D, way: [number, number][], wide: number, colour: string, alpha: number) {
  const sides: [number, number][][] = [[], []];
  way.forEach(([x, y], k) => {
    const [a, b] = [way[Math.max(0, k - 1)], way[Math.min(way.length - 1, k + 1)]];
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const half = ((wide / 2) * (k / way.length) ** 1.5) / long;
    const [nx, ny] = [(a[1] - b[1]) * half, (b[0] - a[0]) * half];
    sides[0].push([x + nx, y + ny]);
    sides[1].unshift([x - nx, y - ny]);
  });
  ink.fillStyle = colour;
  ink.globalAlpha = alpha;
  ink.beginPath();
  for (const p of sides.flat()) ink.lineTo(...p);
  ink.fill();
  ink.globalAlpha = 1;
}

/** A quick generator of numbers from 0 to 1 (xorshift), for lattices with many thousands of sites. */
export function dice(seed: number): () => number {
  let s = seed | 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return (s >>> 0) / 4294967296;
  };
}
