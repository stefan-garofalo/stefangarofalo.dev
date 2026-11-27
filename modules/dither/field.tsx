"use client";

import { useEffect, useRef } from "react";
import {
  bindContextLifecycle,
  buildFullscreenProgram,
  GLSL_DITHER,
  observeTheme,
  pixelGridFor,
  readColor,
  rendersStill,
  toUnit,
} from "./core";

const FRAME_INTERVAL = 1000 / 12;

// The page's ground is a quiet dither field: sparse dust that drifts slowly
// and moves with the scroll. It does not react to the cursor.
const FRAGMENT_SHADER = `
precision highp float;
uniform vec2 uRes;
uniform float uTime;
uniform float uScroll;
uniform vec3 uBg;
uniform vec3 uDust;

${GLSL_DITHER}
void main() {
  vec2 px = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
  vec2 cell = floor(px);
  float th = bayer8(cell);
  float t = uTime;
  vec3 color = uBg;

  vec2 drift = vec2(t * 1.2, uScroll * 0.35 - t * 0.6);
  float dust = noise((px + drift) * 0.045) * 0.65 + noise((px - drift * 1.7) * 0.11) * 0.35;
  if (th < smoothstep(0.62, 0.95, dust) * 0.22) color = uDust;

  gl_FragColor = vec4(color, 1.0);
}
`;

interface FieldUniforms {
  bg: WebGLUniformLocation | null;
  dust: WebGLUniformLocation | null;
  resolution: WebGLUniformLocation | null;
  scroll: WebGLUniformLocation | null;
  time: WebGLUniformLocation | null;
}

const locateUniforms = (gl: WebGLRenderingContext, program: WebGLProgram): FieldUniforms => ({
  bg: gl.getUniformLocation(program, "uBg"),
  dust: gl.getUniformLocation(program, "uDust"),
  resolution: gl.getUniformLocation(program, "uRes"),
  scroll: gl.getUniformLocation(program, "uScroll"),
  time: gl.getUniformLocation(program, "uTime"),
});

// The canvas stays hidden (see .dither-field in global.css) until it has
// drawn a frame, so a failed or lost context never shows as a black box.
export const DitherField = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const gl = canvas?.getContext("webgl", {
      alpha: false,
      antialias: false,
      powerPreference: "low-power",
      preserveDrawingBuffer: true,
    });
    if (!canvas || !gl) {
      return;
    }
    const still = rendersStill(gl);
    const startTime = performance.now();
    let uniforms: FieldUniforms | null = null;
    let columns = 1;
    let rows = 1;
    let cssCell = 3;
    let animationFrame = 0;
    let lastFrame = 0;
    let scrollFrame = 0;

    const applyPalette = () => {
      if (!uniforms) {
        return;
      }
      const styles = getComputedStyle(document.documentElement);
      gl.uniform3fv(uniforms.bg, toUnit([readColor(styles, "--background")]));
      gl.uniform3fv(uniforms.dust, toUnit([readColor(styles, "--field-dust")]));
    };

    const measure = () => {
      const grid = pixelGridFor(window.innerWidth, window.innerHeight);
      ({ columns, rows } = grid);
      cssCell = grid.displayWidth / columns;
      canvas.width = columns;
      canvas.height = rows;
      canvas.style.width = `${grid.displayWidth}px`;
      canvas.style.height = `${grid.displayHeight}px`;
      gl.viewport(0, 0, columns, rows);
    };

    const render = (now: number) => {
      if (!uniforms) {
        return;
      }
      const seconds = still ? 4 : (now - startTime) / 1000;
      gl.uniform2f(uniforms.resolution, columns, rows);
      gl.uniform1f(uniforms.time, seconds % 3600);
      gl.uniform1f(uniforms.scroll, window.scrollY / cssCell);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };

    const tick = (now: number) => {
      animationFrame = requestAnimationFrame(tick);
      if (now - lastFrame < FRAME_INTERVAL) {
        return;
      }
      lastFrame = now;
      render(now);
    };

    const start = () => {
      if (!animationFrame && uniforms && !still && !document.hidden) {
        animationFrame = requestAnimationFrame(tick);
      }
    };

    let cancelBuild: (() => void) | undefined;
    const halt = () => {
      cancelBuild?.();
      cancelAnimationFrame(animationFrame);
      animationFrame = 0;
      uniforms = null;
      delete canvas.dataset.ready;
    };

    const boot = () => {
      cancelBuild = buildFullscreenProgram(gl, FRAGMENT_SHADER, (program) => {
        uniforms = locateUniforms(gl, program);
        measure();
        applyPalette();
        render(performance.now());
        canvas.dataset.ready = "true";
        start();
      });
    };

    // Moving dust follows the scroll, so a scroll repaints on the next frame.
    const handleScroll = () => {
      if (!still && !scrollFrame) {
        scrollFrame = requestAnimationFrame(() => {
          scrollFrame = 0;
          render(performance.now());
        });
      }
    };

    const handleResize = () => {
      measure();
      render(performance.now());
    };

    const handleTheme = () => {
      applyPalette();
      render(performance.now());
    };

    const handleVisibility = () => {
      cancelAnimationFrame(animationFrame);
      animationFrame = 0;
      start();
    };

    const releaseContext = bindContextLifecycle(canvas, gl, boot, halt);
    const stopObservingTheme = observeTheme(handleTheme);
    window.addEventListener("resize", handleResize);
    window.addEventListener("scroll", handleScroll, { passive: true });
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      cancelBuild?.();
      cancelAnimationFrame(animationFrame);
      cancelAnimationFrame(scrollFrame);
      stopObservingTheme();
      window.removeEventListener("resize", handleResize);
      window.removeEventListener("scroll", handleScroll);
      document.removeEventListener("visibilitychange", handleVisibility);
      releaseContext();
    };
  }, []);

  return <canvas aria-hidden="true" className="dither-field" ref={canvasRef} />;
};
