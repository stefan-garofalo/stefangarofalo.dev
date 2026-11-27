// Shared helpers for the dithered canvas scenes: the Bayer matrix, crisp
// pixel-grid sizing, theme colour tokens, seeded noise, and the WebGL
// program and GLSL helpers.

export type Rgb = [number, number, number];

// Classic 8x8 ordered-dither matrix, normalised to thresholds in (0, 1).
const BAYER_8_SOURCE = [
  0, 32, 8, 40, 2, 34, 10, 42, 48, 16, 56, 24, 50, 18, 58, 26, 12, 44, 4, 36, 14, 46, 6, 38, 60, 28,
  52, 20, 62, 30, 54, 22, 3, 35, 11, 43, 1, 33, 9, 41, 51, 19, 59, 27, 49, 17, 57, 25, 15, 47, 7,
  39, 13, 45, 5, 37, 63, 31, 55, 23, 61, 29, 53, 21,
];

export const BAYER_8 = Float32Array.from(BAYER_8_SOURCE, (value) => (value + 0.5) / 64);

export const bayerAt = (x: number, y: number) => BAYER_8[(y % 8) * 8 + (x % 8)];

export const CSS_PIXEL = 3;

export interface PixelGrid {
  columns: number;
  displayHeight: number;
  displayWidth: number;
  rows: number;
}

// Snap the dither pixel to a whole number of device pixels so every block on
// screen has the same size, then cover the box with whole blocks.
export const pixelGridFor = (width: number, height: number, cssPixel = CSS_PIXEL): PixelGrid => {
  const ratio = window.devicePixelRatio || 1;
  const devicePixel = Math.max(1, Math.round(cssPixel * ratio));
  const columns = Math.max(1, Math.ceil((width * ratio) / devicePixel));
  const rows = Math.max(1, Math.ceil((height * ratio) / devicePixel));

  return {
    columns,
    displayHeight: (rows * devicePixel) / ratio,
    displayWidth: (columns * devicePixel) / ratio,
    rows,
  };
};

export const parseColor = (value: string, fallback: Rgb): Rgb => {
  let digits = /^#(?<digits>[\da-f]{3}|[\da-f]{6})$/iu.exec(value.trim())?.groups?.digits;
  if (!digits) {
    return fallback;
  }
  if (digits.length === 3) {
    digits = [...digits].map((digit) => digit + digit).join("");
  }
  const number = Number.parseInt(digits, 16);
  return [Math.floor(number / 65_536) % 256, Math.floor(number / 256) % 256, number % 256];
};

export const readColor = (styles: CSSStyleDeclaration, name: string) =>
  parseColor(styles.getPropertyValue(name), [255, 0, 255]);

export const readRamp = (styles: CSSStyleDeclaration, prefix: string, length: number) =>
  Array.from({ length }, (_, index) => readColor(styles, `${prefix}-${index}`));

export const isDayTheme = () => document.documentElement.dataset.theme === "light";

export const observeTheme = (onChange: () => void) => {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, {
    attributeFilter: ["data-theme"],
    attributes: true,
  });
  return () => observer.disconnect();
};

export const hashString = (value: string) => {
  let hash = 7;
  for (const character of value) {
    hash = (hash * 31 + (character.codePointAt(0) ?? 0)) % 2_147_483_647;
  }
  return hash / 2_147_483_647;
};

const fractional = (value: number) => value - Math.floor(value);

export const hash2 = (x: number, y: number) =>
  fractional(Math.sin(x * 127.1 + y * 311.7) * 43_758.5453);

const smooth = (value: number) => value * value * (3 - 2 * value);

export const valueNoise = (x: number, y: number) => {
  const cellX = Math.floor(x);
  const cellY = Math.floor(y);
  const fx = smooth(x - cellX);
  const fy = smooth(y - cellY);
  const top = hash2(cellX, cellY) + (hash2(cellX + 1, cellY) - hash2(cellX, cellY)) * fx;
  const bottom =
    hash2(cellX, cellY + 1) + (hash2(cellX + 1, cellY + 1) - hash2(cellX, cellY + 1)) * fx;
  return top + (bottom - top) * fy;
};

export const fbm = (x: number, y: number, octaves = 5) => {
  let total = 0;
  let amplitude = 0.5;
  let frequency = 1;
  let weight = 0;
  for (let octave = 0; octave < octaves; octave += 1) {
    total += valueNoise(x * frequency, y * frequency) * amplitude;
    weight += amplitude;
    amplitude *= 0.5;
    frequency *= 2.03;
  }
  return total / weight;
};

export const prefersReducedMotion = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const SOFTWARE_RENDERER = /swiftshader|llvmpipe|softpipe|software/iu;

// A WebGL scene holds one still frame under reduced motion, and on software
// WebGL (no usable GPU), where every frame runs on the CPU and stalls the main
// thread for whole seconds.
export const rendersStill = (gl: WebGLRenderingContext) => {
  if (prefersReducedMotion()) {
    return true;
  }
  const info = gl.getExtension("WEBGL_debug_renderer_info");
  return SOFTWARE_RENDERER.test(
    String(gl.getParameter(info?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER)),
  );
};

// Colours as 0..1 channels, flattened for vec3 uniforms.
export const toUnit = (colors: Rgb[]) =>
  Float32Array.from(colors.flat(), (channel) => channel / 255);

// GLSL shared by the WebGL scenes: the 8x8 Bayer threshold and value noise.
export const GLSL_DITHER = `
float bayer2(vec2 a) { a = floor(a); return fract(dot(a, vec2(0.5, a.y * 0.75))); }
float bayer4(vec2 a) { return bayer2(0.5 * a) * 0.25 + bayer2(a); }
float bayer8(vec2 a) { return bayer4(0.5 * a) * 0.25 + bayer2(a); }

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash(i);
  float b = hash(i + vec2(1.0, 0.0));
  float c = hash(i + vec2(0.0, 1.0));
  float d = hash(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}
`;

const VERTEX_SHADER = `
attribute vec2 aPosition;
void main() { gl_Position = vec4(aPosition, 0.0, 1.0); }
`;

const attachShader = (
  gl: WebGLRenderingContext,
  program: WebGLProgram,
  type: number,
  source: string,
) => {
  const shader = gl.createShader(type);
  if (shader) {
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  return shader;
};

const pendingRelease = new WeakMap<HTMLCanvasElement, number>();

// Ties a WebGL scene to the browser's context lifecycle. `boot` (re)builds
// every GL resource and starts drawing: first in a task of its own, so scene
// setup does not lengthen the task that runs every effect after hydration,
// and again whenever a lost context is restored (Safari drops contexts on
// background, bfcache and memory pressure). `halt` stops drawing while the
// context is gone. On
// cleanup the context is released a tick later, so client navigation never
// piles up live contexts; a remount of the same canvas cancels the release.
export const bindContextLifecycle = (
  canvas: HTMLCanvasElement,
  gl: WebGLRenderingContext,
  boot: () => void,
  halt: () => void,
) => {
  window.clearTimeout(pendingRelease.get(canvas));
  const handleLost = (event: Event) => {
    event.preventDefault();
    halt();
  };
  canvas.addEventListener("webglcontextlost", handleLost);
  canvas.addEventListener("webglcontextrestored", boot);
  const firstBoot = window.setTimeout(boot, 0);
  return () => {
    window.clearTimeout(firstBoot);
    canvas.removeEventListener("webglcontextlost", handleLost);
    canvas.removeEventListener("webglcontextrestored", boot);
    pendingRelease.set(
      canvas,
      window.setTimeout(() => gl.getExtension("WEBGL_lose_context")?.loseContext(), 0),
    );
  };
};

// Builds the fragment shader over one triangle that covers the whole
// viewport. Status checks wait for the compiler, so with
// KHR_parallel_shader_compile the driver compiles off the main thread and the
// program is polled once a frame; `ready` runs once it links, never if WebGL
// cannot build it. Returns a function that cancels a pending build.
export const buildFullscreenProgram = (
  gl: WebGLRenderingContext,
  fragmentShader: string,
  ready: (program: WebGLProgram) => void,
) => {
  let frame = 0;
  const cancel = () => cancelAnimationFrame(frame);
  const program = gl.createProgram();
  if (!program) {
    return cancel;
  }
  const shaders = [
    attachShader(gl, program, gl.VERTEX_SHADER, VERTEX_SHADER),
    attachShader(gl, program, gl.FRAGMENT_SHADER, fragmentShader),
  ];
  gl.linkProgram(program);
  const parallel = gl.getExtension("KHR_parallel_shader_compile");

  const finish = () => {
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      for (const shader of shaders) {
        if (shader && !gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
          console.error(gl.getShaderInfoLog(shader));
        }
      }
      console.error(gl.getProgramInfoLog(program));
      return;
    }
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const position = gl.getAttribLocation(program, "aPosition");
    gl.enableVertexAttribArray(position);
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
    ready(program);
  };

  const poll = () => {
    if (parallel && !gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR)) {
      frame = requestAnimationFrame(poll);
      return;
    }
    finish();
  };

  poll();
  return cancel;
};
