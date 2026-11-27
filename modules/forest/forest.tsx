"use client";

import { useEffect, useRef } from "react";
import {
  bindContextLifecycle,
  buildFullscreenProgram,
  buildKnockoutField,
  GLSL_DITHER,
  isDayTheme,
  isKnockoutSettle,
  KNOCKOUT_RADIUS,
  knockoutBytes,
  observeTheme,
  pixelGridFor,
  readColor,
  readRamp,
  rendersStill,
  toUnit,
} from "../dither";
import { decodeForestLuminance, FOREST_SOURCE_HEIGHT, FOREST_SOURCE_WIDTH } from "./source-data";

// A 220x66 source cell is drawn 0.56 times as wide as it is tall.
const FOREST_ASPECT = (FOREST_SOURCE_WIDTH * 0.56) / FOREST_SOURCE_HEIGHT;
const FRAME_INTERVAL = 1000 / 30;
const THEME_DURATION = 1600;
const WAKE_LENGTH = 12;
const WAKE_LIFETIME = 1.8;

// Every pixel of the scene is chosen from a four-colour ramp with an 8x8
// Bayer threshold, so the whole forest is ordered dither, never a blend.
const FRAGMENT_SHADER = `
precision highp float;

uniform vec2 uRes;
uniform float uTime;
uniform float uDay;
uniform float uScroll;
uniform float uWind;
uniform vec3 uPointer;
uniform vec4 uWake[${WAKE_LENGTH}];
uniform vec4 uForestBox;
uniform float uReveal;
uniform vec3 uSky[4];
uniform vec3 uLeaf[4];
uniform vec3 uGlow[4];
uniform vec3 uMoon;
uniform vec3 uSun;
uniform vec3 uBg;
uniform sampler2D uForest;
uniform sampler2D uKnock;

${GLSL_DITHER}
float hash1(float n) { return fract(sin(n * 12.9898) * 43758.5453); }

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    v += noise(p) * a;
    p = p * 2.03 + 17.1;
    a *= 0.5;
  }
  return v / 0.9375;
}

vec3 pick(vec3 a, vec3 b, vec3 c, vec3 d, float i) {
  if (i < 0.5) return a;
  if (i < 1.5) return b;
  if (i < 2.5) return c;
  return d;
}

float level(float v, float th) {
  v = clamp(v, 0.0, 0.999) * 3.0;
  float i = floor(v);
  return i + step(th, v - i);
}

vec3 skyRamp(float v, float th) { return pick(uSky[0], uSky[1], uSky[2], uSky[3], level(v, th)); }
vec3 leafRamp(float v, float th) { return pick(uLeaf[0], uLeaf[1], uLeaf[2], uLeaf[3], level(v, th)); }
vec3 glowRamp(float v, float th) { return pick(uGlow[0], uGlow[1], uGlow[2], uGlow[3], level(v, th)); }

void main() {
  vec2 px = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
  vec2 cell = floor(px);
  float th = bayer8(cell);
  float th2 = bayer8(cell + vec2(4.0, 3.0));
  vec2 uv = px / uRes;
  float t = uTime;
  float night = 1.0 - uDay;
  float minRes = min(uRes.x, uRes.y);
  vec2 ptr = uPointer.xy;
  float ptrOn = uPointer.z;
  float skyDrift = uScroll * 0.22;

  // The cursor's wake: recent cursor samples carry their sideways speed, so
  // the trees bend the way the cursor sweeps and settle back slowly.
  float wake = 0.0;
  for (int i = 0; i < ${WAKE_LENGTH}; i++) {
    vec4 w = uWake[i];
    if (w.w < ${WAKE_LIFETIME.toFixed(1)}) {
      float life = 1.0 - w.w / ${WAKE_LIFETIME.toFixed(1)};
      vec2 d = px - w.xy;
      float r = minRes * (0.11 + w.w * 0.2);
      wake += w.z * exp(-dot(d, d) / (r * r)) * life * life;
    }
  }
  wake *= 0.004;
  wake = 4.2 * wake / (1.0 + abs(wake));

  float horizon = (uForestBox.y + uForestBox.w * 0.36) / uRes.y;

  // Sky, brightening toward the treeline.
  float skyV = 0.05 + 0.8 * smoothstep(-0.15, horizon, uv.y);
  vec2 moonPos = (mix(vec2(0.79, 0.2), vec2(1.05, 0.95), uDay) + vec2(0.0, skyDrift)) * uRes;
  vec2 sunPos = (mix(vec2(-0.05, 0.95), vec2(0.77, 0.19), uDay) + vec2(0.0, skyDrift)) * uRes;
  float bodyR = minRes * 0.05;
  float dMoon = length(px - moonPos);
  float dSun = length(px - sunPos);
  skyV += exp(-max(dMoon - bodyR, 0.0) / (bodyR * 1.7)) * 0.5 * night;
  skyV += exp(-max(dSun - bodyR, 0.0) / (bodyR * 2.4)) * 0.6 * uDay;
  float rayAngle = atan(px.y - sunPos.y, px.x - sunPos.x);
  skyV += step(0.55, sin(rayAngle * 14.0 + t * 0.12)) * exp(-max(dSun - bodyR, 0.0) / (bodyR * 4.0)) * uDay * 0.28;
  float cloud = fbm(vec2(uv.x * 2.4 - t * 0.008, (uv.y - skyDrift) * 6.5));
  float cloudMask = smoothstep(0.55, 0.78, cloud) * (1.0 - smoothstep(horizon * 0.6, horizon, uv.y));
  skyV += cloudMask * mix(0.16, 0.5, uDay);
  vec3 color = skyRamp(skyV, th);

  // Stars that wink as small pixel crosses.
  vec2 starCell = floor(cell / 7.0 - vec2(0.0, floor(skyDrift * uRes.y) / 7.0));
  float sh = hash(starCell + 3.7);
  if (sh > 0.8 && uv.y < horizon * 0.85) {
    vec2 sp = starCell * 7.0 + vec2(0.0, floor(skyDrift * uRes.y)) + floor(vec2(hash(starCell + 1.3), hash(starCell + 9.1)) * 5.0) + 1.0;
    vec2 dd = abs(cell - sp);
    float tw = 0.5 + 0.5 * sin(t * (0.12 + sh * 0.3) + sh * 60.0);
    float arm = sh > 0.985 ? step(0.94, tw) : 0.0;
    float on = dd.x + dd.y < 0.5 ? 1.0 : 0.0;
    if ((dd.x < 0.5 && dd.y <= arm) || (dd.y < 0.5 && dd.x <= arm)) on = max(on, 0.75);
    if (on > 0.0 && th < on * (0.55 + 0.45 * tw) * night) color = uMoon;
  }

  // Now and then, a single shooting star.
  float period = 13.0;
  float seg = floor(t / period);
  float local = t - seg * period;
  if (local < 1.1 && night > 0.3 && hash1(seg * 5.3 + 2.0) > 0.45) {
    vec2 s0 = vec2(0.1 + 0.6 * hash1(seg * 3.1), 0.03 + 0.18 * hash1(seg * 7.7)) * uRes;
    vec2 dir = normalize(vec2(1.0, 0.35 + 0.3 * hash1(seg * 1.9)));
    vec2 rel = px - (s0 + dir * local * minRes * 0.9);
    float along = -dot(rel, dir);
    float across = abs(rel.x * dir.y - rel.y * dir.x);
    float tail = minRes * 0.18;
    if (along > -1.0 && along < tail && across < 1.0) {
      float fade = (1.0 - along / tail) * (1.0 - local / 1.1);
      if (th < fade * night * 1.4) color = uMoon;
    }
  }

  // Moon, a dithered gibbous disc, and the sun.
  if (dMoon < bodyR) {
    float shadow = length(px - moonPos - vec2(bodyR * 0.55, -bodyR * 0.25));
    vec3 moonColor = noise((px - moonPos) / bodyR * 2.3 + 4.0) > 0.68 && th < 0.7 ? uSky[3] : uMoon;
    if (shadow < bodyR && th < 0.9) moonColor = skyRamp(skyV * 0.6, th2);
    if (th < night * 1.2) color = moonColor;
  }
  if (dSun < bodyR && th < uDay * 1.2) color = uSun;

  // Two mountain ridges behind the forest.
  float ptrX = ptrOn * (ptr.x / uRes.x - 0.5);
  float ridgeFar = horizon - 0.03 - 0.15 * fbm(vec2(uv.x * 2.1 + 3.0 + ptrX * 0.02, 1.7)) + skyDrift * 0.5;
  float ridgeNear = horizon + 0.02 - 0.1 * fbm(vec2(uv.x * 3.4 + 11.0 + ptrX * 0.04, 4.2)) + skyDrift * 0.3;
  if (uv.y > ridgeFar) color = skyRamp(mix(0.42, 0.56, uDay) - (uv.y - ridgeFar) * 0.5, th);
  if (uv.y > ridgeNear) color = skyRamp(mix(0.28, 0.44, uDay) - (uv.y - ridgeNear) * 0.4, th2);

  // The forest: the calibrated luminance map, bent by the wind and the cursor.
  vec2 f = (px - uForestBox.xy) / uForestBox.zw;
  float tall = clamp(1.0 - f.y, 0.0, 1.0);
  vec2 toPtr = px - ptr;
  float reach = minRes * 0.24;
  float near = exp(-dot(toPtr, toPtr) / (reach * reach)) * ptrOn;
  float gust = (0.5 + 0.5 * sin(f.x * 4.0 - t * 0.9) * sin(f.x * 1.7 - t * 0.37 + 1.3)) * (1.0 + uWind * 2.2) + uWind * sin(t * 5.0 + f.x * 12.0) * 0.6;
  float sway = (sin(t * 1.8 + f.x * 38.0 + f.y * 6.0) * 0.22 + gust * 0.9 - 0.45) * pow(tall, 1.5);
  sway += sign(toPtr.x) * near * 0.7 * tall;
  sway += (wake + sin(t * 13.0 + cell.x * 0.9) * abs(wake) * 0.16) * pow(tall, 1.2);
  vec2 suv = vec2(f.x - sway * 1.3 / ${FOREST_SOURCE_WIDTH}.0, clamp(f.y, 0.0, 1.0));
  float lum = texture2D(uForest, suv).r;
  float lumRight = texture2D(uForest, suv + vec2(1.0 / ${FOREST_SOURCE_WIDTH}.0, 0.0)).r;
  float lumBelow = texture2D(uForest, suv + vec2(0.0, 1.0 / ${FOREST_SOURCE_HEIGHT}.0)).r;
  float density = 1.0 - lum + (hash(cell) - 0.5) * 0.08;
  density = mix(density, 0.92, smoothstep(0.78, 0.94, f.y));
  float treeMask = smoothstep(0.3, 0.58, density) * smoothstep(0.0, 0.05, f.y);
  float depth = clamp(f.y, 0.0, 1.0);
  float leafV = mix(0.7, 0.2, pow(depth, 0.8));
  leafV += clamp((lumRight - lum - (lumBelow - lum)) * 5.0, 0.0, 1.0) * 0.45 * (1.0 - depth * 0.75);
  leafV += abs(wake) * 0.1 * night;
  float lantern = near * night;
  leafV += lantern * 0.6;
  vec3 leaf = leafRamp(leafV, th2);
  if (th2 < lantern * lantern * 0.7) leaf = glowRamp(0.1 + lantern * 0.6, th);
  if (th < treeMask) color = leaf;

  // Mist drifting through the far trees.
  float mistOffset = (uv.y - horizon - 0.1) / 0.08;
  float mistBand = exp(-mistOffset * mistOffset);
  float mist = fbm(vec2(uv.x * 3.0 - t * 0.025, uv.y * 9.0 + t * 0.01)) * mistBand;
  if (th2 < smoothstep(0.32, 0.8, mist) * 0.5) color = skyRamp(mix(0.5, 0.86, uDay), th);

  // Birds crossing the day sky.
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    vec2 bp = vec2(fract(t * (0.011 + fi * 0.003) + fi * 0.27) * 1.3 - 0.15, 0.1 + 0.12 * hash1(fi * 9.1) + 0.012 * sin(t * 0.7 + fi)) * uRes;
    vec2 bd = cell - floor(bp);
    float ax = abs(bd.x);
    float flap = step(0.5, fract(t * 2.4 + fi * 0.37));
    float wingY = flap > 0.5 ? -ax : -min(ax, 1.0);
    if (ax <= 2.0 && bd.y == wingY && th < uDay * 1.3 - 0.3) color = uLeaf[1];
  }

  // Dissolve behind the hero text and into the page at the bottom.
  // Text knockout: the dither thins toward the words and parts in a crisp,
  // breathing halo around every letter; a faint lit rim traces the words.
  float knock = texture2D(uKnock, (cell + 0.5) / uRes).r * ${KNOCKOUT_RADIUS}.0;
  float breathe = 0.7 * sin(t * 0.9 + cell.x * 0.045 + cell.y * 0.06);
  float halo = 1.0 - smoothstep(0.8, 2.6 + breathe * 0.5, knock);
  float zone = pow(1.0 - smoothstep(1.5, ${KNOCKOUT_RADIUS}.0, knock), mix(2.2, 1.3, uDay)) * mix(0.86, 1.0, uDay);
  float keepMoon = night * (1.0 - smoothstep(bodyR * 1.6, bodyR * 3.2, dMoon));
  float keepSun = uDay * (1.0 - smoothstep(bodyR * 1.6, bodyR * 3.2, dSun));
  zone *= 1.0 - max(keepMoon, keepSun);
  float rimOffset = knock - 3.8 - breathe;
  float rim = exp(-rimOffset * rimOffset) * lantern * 1.2;
  if (th2 < zone) color = uBg;
  if (th < rim * 0.55) color = skyRamp(mix(0.62, 0.3, uDay), th2);
  if (th < halo) color = uBg;

  // The scene develops in on arrival, growing up from the ground.
  float develop = clamp(1.25 - uReveal * 2.0 + (1.0 - uv.y) * 0.75, 0.0, 1.0);
  if (th2 < develop) color = uBg;
  if (th2 < smoothstep(0.8, 1.0, uv.y)) color = uBg;

  gl_FragColor = vec4(color, 1.0);
}
`;

interface ScenePalette {
  bg: Float32Array;
  glow: Float32Array;
  leaf: Float32Array;
  moon: Float32Array;
  sky: Float32Array;
  sun: Float32Array;
}

const readScenePalette = (): ScenePalette => {
  const styles = getComputedStyle(document.documentElement);
  return {
    bg: toUnit([readColor(styles, "--background")]),
    glow: toUnit(readRamp(styles, "--glow", 4)),
    leaf: toUnit(readRamp(styles, "--leaf", 4)),
    moon: toUnit([readColor(styles, "--moon")]),
    sky: toUnit(readRamp(styles, "--sky", 4)),
    sun: toUnit([readColor(styles, "--sun")]),
  };
};

const mixPalette = (from: ScenePalette, to: ScenePalette, amount: number): ScenePalette => {
  const mixChannel = (a: Float32Array, b: Float32Array) =>
    a.map((value, index) => value + (b[index] - value) * amount);
  return {
    bg: mixChannel(from.bg, to.bg),
    glow: mixChannel(from.glow, to.glow),
    leaf: mixChannel(from.leaf, to.leaf),
    moon: mixChannel(from.moon, to.moon),
    sky: mixChannel(from.sky, to.sky),
    sun: mixChannel(from.sun, to.sun),
  };
};

const uploadForest = (gl: WebGLRenderingContext) => {
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.texImage2D(
    gl.TEXTURE_2D,
    0,
    gl.LUMINANCE,
    FOREST_SOURCE_WIDTH,
    FOREST_SOURCE_HEIGHT,
    0,
    gl.LUMINANCE,
    gl.UNSIGNED_BYTE,
    decodeForestLuminance(),
  );
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
};

// Cover the canvas with the forest, anchored to the bottom edge.
const forestBoxFor = (columns: number, rows: number) => {
  let height = rows * 0.74;
  let width = height * FOREST_ASPECT;
  if (width < columns) {
    width = columns;
    height = columns / FOREST_ASPECT;
  }
  return [(columns - width) / 2, rows - height + rows * 0.03, width, height];
};

const easeInOut = (value: number) => (value < 0.5 ? 4 * value ** 3 : 1 - (-2 * value + 2) ** 3 / 2);

interface SceneLocations {
  bg: WebGLUniformLocation | null;
  day: WebGLUniformLocation | null;
  forest: WebGLUniformLocation | null;
  forestBox: WebGLUniformLocation | null;
  glow: WebGLUniformLocation | null;
  knock: WebGLUniformLocation | null;
  leaf: WebGLUniformLocation | null;
  moon: WebGLUniformLocation | null;
  pointer: WebGLUniformLocation | null;
  resolution: WebGLUniformLocation | null;
  reveal: WebGLUniformLocation | null;
  scroll: WebGLUniformLocation | null;
  sky: WebGLUniformLocation | null;
  sun: WebGLUniformLocation | null;
  time: WebGLUniformLocation | null;
  wake: WebGLUniformLocation | null;
  wind: WebGLUniformLocation | null;
}

const locateUniforms = (gl: WebGLRenderingContext, program: WebGLProgram): SceneLocations => {
  const find = (name: string) => gl.getUniformLocation(program, name);
  return {
    bg: find("uBg"),
    day: find("uDay"),
    forest: find("uForest"),
    forestBox: find("uForestBox"),
    glow: find("uGlow"),
    knock: find("uKnock"),
    leaf: find("uLeaf"),
    moon: find("uMoon"),
    pointer: find("uPointer"),
    resolution: find("uRes"),
    reveal: find("uReveal"),
    scroll: find("uScroll"),
    sky: find("uSky"),
    sun: find("uSun"),
    time: find("uTime"),
    wake: find("uWake"),
    wind: find("uWind"),
  };
};

interface WakeSample {
  time: number;
  vx: number;
  x: number;
  y: number;
}

interface DitherForestProps {
  className?: string;
}

export const DitherForest = ({ className = "" }: DitherForestProps) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) {
      return;
    }
    const gl = canvas.getContext("webgl", {
      alpha: false,
      antialias: false,
      powerPreference: "low-power",
      preserveDrawingBuffer: false,
    });
    if (!gl) {
      return;
    }
    // GL resources live only while the context does; boot() rebuilds them.
    let scene: { knockTexture: WebGLTexture | null; locations: SceneLocations } | null = null;

    const surface = container.closest<HTMLElement>("[data-dither-surface]") ?? container;
    const still = rendersStill(gl);
    const startTime = performance.now();
    let columns = 1;
    let rows = 1;
    let cssCell = 3;
    // The hero's place in the page, measured on resize: reading layout every
    // frame would force a reflow whenever the DOM had changed.
    let surfaceTop = 0;
    let surfaceHeight = 1;
    let knockTimer = 0;
    let wind = 0;
    let lastScrollY = window.scrollY;
    let lastScrollTime = performance.now();
    let animationFrame = 0;
    let lastFrame = 0;
    let visible = true;
    const pointer = { active: 0, targetActive: 0, targetX: 0, targetY: 0, x: 0, y: 0 };
    const wakeSamples: WakeSample[] = [];
    const wakeData = new Float32Array(WAKE_LENGTH * 4);
    let lastMove = { time: 0, x: 0, y: 0 };
    let palette = readScenePalette();
    let fromPalette = palette;
    let toPalette = palette;
    let day = isDayTheme() ? 1 : 0;
    let fromDay = day;
    let toDay = day;
    let themeStart = -THEME_DURATION;

    // Draws the glyph field for the current layout and uploads it as a texture.
    const uploadKnockout = () => {
      if (!scene) {
        return;
      }
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, scene.knockTexture);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.LUMINANCE,
        columns,
        rows,
        0,
        gl.LUMINANCE,
        gl.UNSIGNED_BYTE,
        knockoutBytes(buildKnockoutField(container, columns, rows, cssCell)),
      );
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.activeTexture(gl.TEXTURE0);
    };

    const measure = () => {
      const bounds = container.getBoundingClientRect();
      const grid = pixelGridFor(bounds.width, bounds.height);
      ({ columns, rows } = grid);
      cssCell = grid.displayWidth / columns;
      canvas.width = columns;
      canvas.height = rows;
      canvas.style.width = `${grid.displayWidth}px`;
      canvas.style.height = `${grid.displayHeight}px`;
      gl.viewport(0, 0, columns, rows);
      const hero = surface.getBoundingClientRect();
      surfaceTop = hero.top + window.scrollY;
      surfaceHeight = Math.max(hero.height, 1);
    };

    const render = (now: number) => {
      if (!scene) {
        return;
      }
      const { locations } = scene;
      const seconds = still ? 14 : ((now - startTime) / 1000) % 3600;
      const themeProgress = Math.min(1, (now - themeStart) / THEME_DURATION);
      const eased = easeInOut(themeProgress);
      palette = mixPalette(fromPalette, toPalette, eased);
      day = fromDay + (toDay - fromDay) * eased;
      pointer.x += (pointer.targetX - pointer.x) * 0.2;
      pointer.y += (pointer.targetY - pointer.y) * 0.2;
      pointer.active += (pointer.targetActive - pointer.active) * 0.08;
      wakeData.fill(99);
      for (const [index, sample] of wakeSamples.entries()) {
        wakeData.set([sample.x, sample.y, sample.vx, (now - sample.time) / 1000], index * 4);
      }
      const scroll = Math.min(1, Math.max(0, (window.scrollY - surfaceTop) / surfaceHeight));

      gl.uniform2f(locations.resolution, columns, rows);
      gl.uniform1f(locations.time, seconds);
      gl.uniform1f(locations.day, day);
      gl.uniform1f(locations.scroll, scroll);
      const { scrollY } = window;
      const velocity = Math.abs(scrollY - lastScrollY) / Math.max(1, now - lastScrollTime);
      lastScrollY = scrollY;
      lastScrollTime = now;
      wind += (Math.min(1, velocity / 2.5) - wind) * 0.08;
      gl.uniform1f(locations.wind, wind);
      gl.uniform3f(locations.pointer, pointer.x, pointer.y, pointer.active);
      gl.uniform4fv(locations.wake, wakeData);
      gl.uniform4fv(locations.forestBox, forestBoxFor(columns, rows));
      gl.uniform1f(locations.reveal, still ? 1 : Math.min(1, (now - startTime) / 2600));
      gl.uniform3fv(locations.sky, palette.sky);
      gl.uniform3fv(locations.leaf, palette.leaf);
      gl.uniform3fv(locations.glow, palette.glow);
      gl.uniform3fv(locations.moon, palette.moon);
      gl.uniform3fv(locations.sun, palette.sun);
      gl.uniform3fv(locations.bg, palette.bg);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };

    // Rebuild the glyph field once fonts and text entrances have settled.
    const syncKnockout = () => {
      window.clearTimeout(knockTimer);
      knockTimer = window.setTimeout(() => {
        uploadKnockout();
        if (still) {
          render(performance.now());
        }
      }, 60);
    };

    const tick = (now: number) => {
      animationFrame = requestAnimationFrame(tick);
      if (now - lastFrame < FRAME_INTERVAL) {
        return;
      }
      lastFrame = now;
      while (wakeSamples.length > 0 && (now - wakeSamples[0].time) / 1000 > WAKE_LIFETIME) {
        wakeSamples.shift();
      }
      render(now);
    };

    const start = () => {
      if (!scene || still || animationFrame || !visible || document.hidden) {
        return;
      }
      animationFrame = requestAnimationFrame(tick);
    };

    const stop = () => {
      cancelAnimationFrame(animationFrame);
      animationFrame = 0;
    };

    // A resize (a browser toolbar hiding on scroll, too) rebuilds the glyph
    // field in the same frame, so the halos never blink out.
    const redraw = () => {
      if (!scene) {
        return;
      }
      measure();
      uploadKnockout();
      render(performance.now());
    };

    const toLocal = (event: PointerEvent) => {
      const bounds = container.getBoundingClientRect();
      return [(event.clientX - bounds.left) / cssCell, (event.clientY - bounds.top) / cssCell];
    };

    // Each move leaves a wake sample carrying the cursor's sideways speed.
    const recordWake = (x: number, y: number, now: number) => {
      const seconds = Math.max(0.008, (now - lastMove.time) / 1000);
      const fresh = now - lastMove.time < 120;
      const vx = fresh ? Math.max(-900, Math.min(900, (x - lastMove.x) / seconds)) : 0;
      lastMove = { time: now, x, y };
      const latest = wakeSamples.at(-1);
      if (!latest || now - latest.time > 28 || Math.abs(latest.x - x) > 4) {
        wakeSamples.push({ time: now, vx, x, y });
        if (wakeSamples.length > WAKE_LENGTH) {
          wakeSamples.shift();
        }
      }
    };

    const handleMove = (event: PointerEvent) => {
      const [x, y] = toLocal(event);
      recordWake(x, y, performance.now());
      pointer.targetX = x;
      pointer.targetY = y;
      if (pointer.active < 0.01) {
        pointer.x = x;
        pointer.y = y;
      }
      pointer.targetActive = event.pointerType === "touch" ? 0 : 1;
    };

    const handleLeave = () => {
      pointer.targetActive = 0;
    };

    const handleTheme = () => {
      const now = performance.now();
      fromPalette = palette;
      fromDay = day;
      toPalette = readScenePalette();
      toDay = isDayTheme() ? 1 : 0;
      themeStart = still ? now - THEME_DURATION : now;
      if (still) {
        render(now);
      }
    };

    const handleVisibility = () => {
      if (document.hidden) {
        stop();
      } else {
        start();
      }
    };

    const resizeObserver = new ResizeObserver(redraw);
    resizeObserver.observe(container);
    const settle = (event: Event) => {
      if (isKnockoutSettle(event)) {
        syncKnockout();
      }
    };
    document.addEventListener("transitionend", settle);
    document.addEventListener("animationend", settle);
    const fontsReady = async () => {
      await document.fonts.ready;
      syncKnockout();
    };
    void fontsReady();
    const intersectionObserver = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) {
        start();
      } else {
        stop();
      }
    });
    intersectionObserver.observe(container);
    const stopObservingTheme = observeTheme(handleTheme);
    surface.addEventListener("pointermove", handleMove);
    surface.addEventListener("pointerleave", handleLeave);
    document.addEventListener("visibilitychange", handleVisibility);

    // While the context is lost the canvas is hidden (global.css keys the
    // .dither-canvas visibility off data-ready), never a black box.
    let cancelBuild: (() => void) | undefined;
    const halt = () => {
      cancelBuild?.();
      stop();
      scene = null;
      delete container.dataset.ready;
    };

    const boot = () => {
      cancelBuild = buildFullscreenProgram(gl, FRAGMENT_SHADER, (program) => {
        uploadForest(gl);
        scene = { knockTexture: gl.createTexture(), locations: locateUniforms(gl, program) };
        gl.uniform1i(scene.locations.forest, 0);
        gl.uniform1i(scene.locations.knock, 1);
        redraw();
        container.dataset.ready = "true";
        start();
      });
    };

    const releaseContext = bindContextLifecycle(canvas, gl, boot, halt);

    return () => {
      cancelBuild?.();
      stop();
      window.clearTimeout(knockTimer);
      resizeObserver.disconnect();
      document.removeEventListener("transitionend", settle);
      document.removeEventListener("animationend", settle);
      intersectionObserver.disconnect();
      stopObservingTheme();
      surface.removeEventListener("pointermove", handleMove);
      surface.removeEventListener("pointerleave", handleLeave);
      document.removeEventListener("visibilitychange", handleVisibility);
      releaseContext();
    };
  }, []);

  return (
    <div aria-hidden="true" className={`dither-canvas ${className}`.trim()} ref={containerRef}>
      <canvas ref={canvasRef} />
    </div>
  );
};
