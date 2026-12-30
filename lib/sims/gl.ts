/**
 * The little that the simulations need from WebGL 2: programs that paint a
 * whole sheet at once or add light at many points, and sheets of fractions to
 * compute on.
 */

import type { Ramp } from "./ramp";

export type GL = WebGL2RenderingContext;
type Value = number | readonly number[] | WebGLTexture;

/** One triangle that covers the sheet. */
const VERTEX = `#version 300 es
out vec2 uv;
void main() {
  uv = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(uv * 2.0 - 1.0, 0.0, 1.0);
}`;

const HEAD = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
in vec2 uv;
`;

/** For the shaders that enlarge a small sheet: a cubic B-spline, from four looks at the texture. */
export const SMOOTHLY = `
vec4 smoothly(sampler2D map, vec2 at) {
  vec2 size = vec2(textureSize(map, 0));
  vec2 p = at * size - 0.5, f = fract(p);
  p -= f;
  vec2 a = (1.0 - f) * (1.0 - f) * (1.0 - f) / 6.0;
  vec2 b = (4.0 - 6.0 * f * f + 3.0 * f * f * f) / 6.0;
  vec2 d = f * f * f / 6.0, c = 1.0 - a - b - d;
  vec2 g = a + b, h = c + d;
  vec2 low = (p - 0.5 + b / g) / size, high = (p + 1.5 + d / h) / size;
  return g.y * (g.x * texture(map, low) + h.x * texture(map, vec2(high.x, low.y)))
       + h.y * (g.x * texture(map, vec2(low.x, high.y)) + h.x * texture(map, high));
}
`;

export class Program {
  private gl: GL;
  private program: WebGLProgram;
  private shaders: WebGLShader[];
  private uniforms: Map<string, WebGLActiveInfo & { at: WebGLUniformLocation }> | null = null;
  private parallel: { COMPLETION_STATUS_KHR: number } | null;
  private cloud: WebGLBuffer | null = null;

  constructor(gl: GL, source: string, vertex = VERTEX) {
    this.gl = gl;
    this.parallel = gl.getExtension("KHR_parallel_shader_compile");
    this.program = gl.createProgram()!;
    this.shaders = [
      [gl.VERTEX_SHADER, vertex],
      [gl.FRAGMENT_SHADER, HEAD + source],
    ].map(([kind, text]) => {
      const shader = gl.createShader(kind as number)!;
      gl.shaderSource(shader, text as string);
      gl.compileShader(shader);
      gl.attachShader(this.program, shader);
      return shader;
    });
    gl.linkProgram(this.program);
  }

  /** Has it been compiled? Asks without waiting, where the browser can tell. */
  get ready(): boolean {
    const { gl, program, parallel } = this;
    if (this.uniforms) return true;
    if (gl.isContextLost()) return false;
    if (parallel && !gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR)) return false;
    if (!gl.getProgramParameter(program, gl.LINK_STATUS))
      throw new Error(this.shaders.map((s) => gl.getShaderInfoLog(s)).join("\n") || gl.getProgramInfoLog(program)!);
    this.uniforms = new Map();
    for (let i = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS) - 1; i >= 0; i--) {
      const { name, size, type } = gl.getActiveUniform(program, i)!;
      this.uniforms.set(name.replace("[0]", ""), { name, size, type, at: gl.getUniformLocation(program, name)! });
    }
    return true;
  }

  /** Paints the whole of a sheet, or the canvas itself. */
  paint(values: Record<string, Value>, onto: Sheet | null) {
    if (!this.prepare(values, onto)) return;
    this.gl.drawArrays(this.gl.TRIANGLES, 0, 3);
  }

  /** Adds light at many points: three numbers for each, which the vertex shader reads as "point". */
  spray(values: Record<string, Value>, onto: Sheet, points: Float32Array, count: number) {
    const { gl } = this;
    if (!count || !this.prepare(values, onto)) return;
    this.cloud ??= gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.cloud);
    gl.bufferData(gl.ARRAY_BUFFER, points.subarray(0, 3 * count), gl.STREAM_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.drawArrays(gl.POINTS, 0, count);
    gl.disable(gl.BLEND);
    gl.disableVertexAttribArray(0);
  }

  private prepare(values: Record<string, Value>, onto: Sheet | null): boolean {
    const { gl } = this;
    if (!this.ready) return false;
    gl.useProgram(this.program);
    let unit = 0;
    for (const [name, value] of Object.entries(values)) {
      const u = this.uniforms!.get(name);
      if (!u) continue; // left out by the compiler
      const list = value as readonly number[];
      if (u.type === gl.SAMPLER_2D) {
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, value as WebGLTexture);
        gl.uniform1i(u.at, unit++);
      } else if (u.type === gl.FLOAT) typeof value === "number" ? gl.uniform1f(u.at, value) : gl.uniform1fv(u.at, list);
      else if (u.type === gl.FLOAT_VEC2) gl.uniform2fv(u.at, list);
      else if (u.type === gl.FLOAT_VEC3) gl.uniform3fv(u.at, list);
      else if (u.type === gl.FLOAT_VEC4) gl.uniform4fv(u.at, list);
      else if (u.type === gl.INT_VEC2) gl.uniform2iv(u.at, list);
      else gl.uniform1i(u.at, value as number);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, onto?.frame ?? null);
    gl.viewport(0, 0, onto?.width ?? gl.drawingBufferWidth, onto?.height ?? gl.drawingBufferHeight);
    return true;
  }

  dispose() {
    if (this.cloud) this.gl.deleteBuffer(this.cloud);
    this.shaders.forEach((s) => this.gl.deleteShader(s));
    this.gl.deleteProgram(this.program);
  }
}

type Kind = "R16F" | "RG32F" | "RGBA16F" | "RGBA32F";

/** A texture to paint on, or several that are painted together. Beyond its edges it begins again, unless told to stop. */
export class Sheet {
  readonly width: number;
  readonly height: number;
  textures: WebGLTexture[];
  frame: WebGLFramebuffer;
  private gl: GL;

  constructor(gl: GL, width: number, height: number, kind: Kind, count = 1, edge: "wrap" | "stop" = "wrap") {
    [this.gl, this.width, this.height] = [gl, width, height];
    const smooth = kind.endsWith("16F") ? gl.LINEAR : gl.NEAREST; // the finer fractions are only read one at a time
    const around = edge === "wrap" ? gl.REPEAT : gl.CLAMP_TO_EDGE;
    this.frame = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.frame);
    this.textures = Array.from({ length: count }, (_, i) => {
      const texture = gl.createTexture()!;
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl[kind], width, height);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, smooth);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, smooth);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, around);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, around);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, texture, 0);
      return texture;
    });
    gl.drawBuffers(this.textures.map((_, i) => gl.COLOR_ATTACHMENT0 + i));
  }

  /** Puts out all the light. */
  clear() {
    const { gl } = this;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.frame);
    this.textures.forEach((_, i) => gl.clearBufferfv(gl.COLOR, i, [0, 0, 0, 0]));
  }

  dispose() {
    this.textures.forEach((t) => this.gl.deleteTexture(t));
    this.gl.deleteFramebuffer(this.frame);
  }
}

/** Two sheets that take turns: one is read while the other is painted. */
export class Pair {
  private sheets: [Sheet, Sheet];

  constructor(...[gl, width, height, kind, count, edge]: ConstructorParameters<typeof Sheet>) {
    this.sheets = [0, 1].map(() => new Sheet(gl, width, height, kind, count, edge)) as [Sheet, Sheet];
  }
  get now() {
    return this.sheets[0];
  }
  get next() {
    return this.sheets[1];
  }
  swap() {
    this.sheets.reverse();
  }
  dispose() {
    this.sheets.forEach((s) => s.dispose());
  }
}

/** A row of colours to look values up in. */
export function palette(gl: GL, colours: Ramp): WebGLTexture {
  const texture = gl.createTexture()!;
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, colours.length / 4, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, colours);
  for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, side, gl.CLAMP_TO_EDGE);
  for (const how of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, how, gl.LINEAR);
  return texture;
}

/** Brings a few numbers back from the graphics card without waiting for it. They arrive some frames later. */
export class Probe {
  private gl: GL;
  private waiting: { sync: WebGLSync; buffer: WebGLBuffer; count: number; tag: number }[] = [];
  private spare: WebGLBuffer[] = [];

  constructor(gl: GL) {
    this.gl = gl;
  }

  ask(sheet: Sheet, layer: number, x: number, y: number, width = 1, height = 1, tag = 0) {
    const { gl } = this;
    if (this.waiting.length > 4) return;
    const count = 4 * width * height;
    const buffer = this.spare.pop() ?? gl.createBuffer()!;
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, buffer);
    gl.bufferData(gl.PIXEL_PACK_BUFFER, 4 * count, gl.STREAM_READ);
    gl.bindFramebuffer(gl.FRAMEBUFFER, sheet.frame);
    gl.readBuffer(gl.COLOR_ATTACHMENT0 + layer);
    gl.readPixels(x, y, width, height, gl.RGBA, gl.FLOAT, 0);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    this.waiting.push({ sync: gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)!, buffer, count, tag });
    gl.flush();
  }

  /** The oldest answer that has arrived, if any. */
  answer(): { values: Float32Array; tag: number } | null {
    const { gl } = this;
    const first = this.waiting[0];
    if (!first || gl.getSyncParameter(first.sync, gl.SYNC_STATUS) !== gl.SIGNALED) return null;
    this.waiting.shift();
    gl.deleteSync(first.sync);
    const values = new Float32Array(first.count);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, first.buffer);
    gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, values);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    this.spare.push(first.buffer);
    return { values, tag: first.tag };
  }

  /** Whatever is still on its way is no longer wanted. */
  forget() {
    for (const { sync, buffer } of this.waiting) {
      this.gl.deleteSync(sync);
      this.spare.push(buffer);
    }
    this.waiting = [];
  }

  dispose() {
    this.forget();
    this.spare.forEach((b) => this.gl.deleteBuffer(b));
  }
}
