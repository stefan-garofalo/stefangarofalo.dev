"use client";

import { useEffect, useRef } from "react";
import { bayerAt, observeTheme, pixelGridFor, prefersReducedMotion, readColor } from "./core";

const SPRING = 0.07;
const DAMPING = 0.84;
const GUST_BAND = 9;
const GUST_DECAY = 0.82;
const FRAME_INTERVAL = 1000 / 45;

const readPalette = () => {
  const styles = getComputedStyle(document.documentElement);
  return [readColor(styles, "--text-primary"), readColor(styles, "--text-secondary")] as const;
};

interface ParticleTextProps {
  text: string;
}

// The footer name is drawn from pixel particles. They assemble when the
// footer comes into view; the cursor blows through them like wind, carrying
// a vertical band of pixels the way it sweeps before they settle home.
export const ParticleText = ({ text }: ParticleTextProps) => {
  const wrapperRef = useRef<HTMLParagraphElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const wrapper = wrapperRef.current;
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!wrapper || !canvas || !context || prefersReducedMotion()) {
      return;
    }
    let columns = 1;
    let rows = 1;
    let cssCell = 3;
    let home = new Float32Array();
    let position = new Float32Array();
    let velocity = new Float32Array();
    let weight = new Float32Array();
    let count = 0;
    let image = context.createImageData(1, 1);
    let [ink, dim] = readPalette();
    const pointer = { time: 0, vx: 0, vy: 0, x: -999, y: -999 };
    let animationFrame = 0;
    let lastFrame = 0;
    let assembled = false;

    const sample = () => {
      const bounds = wrapper.getBoundingClientRect();
      const grid = pixelGridFor(bounds.width, bounds.height);
      ({ columns, rows } = grid);
      cssCell = grid.displayWidth / columns;
      canvas.width = columns;
      canvas.height = rows;
      canvas.style.width = `${grid.displayWidth}px`;
      canvas.style.height = `${grid.displayHeight}px`;
      const styles = getComputedStyle(wrapper);
      const offscreen = document.createElement("canvas");
      offscreen.width = columns;
      offscreen.height = rows;
      const mask = offscreen.getContext("2d", { willReadFrequently: true });
      if (!mask) {
        return;
      }
      const fontSize = Number(styles.fontSize.replace("px", "")) / cssCell;
      mask.font = `${styles.fontWeight} ${fontSize}px ${styles.fontFamily}`;
      mask.textBaseline = "middle";
      if ("letterSpacing" in mask) {
        mask.letterSpacing = styles.letterSpacing;
      }
      mask.fillStyle = "#fff";
      mask.fillText(text, 0, rows / 2 + fontSize * 0.04);
      const pixels = mask.getImageData(0, 0, columns, rows).data;
      const lit: number[] = [];
      for (let index = 0; index < columns * rows; index += 1) {
        if (pixels[index * 4 + 3] > 110) {
          lit.push(index % columns, Math.floor(index / columns));
        }
      }
      count = lit.length / 2;
      home = Float32Array.from(lit);
      position = new Float32Array(lit.length);
      velocity = new Float32Array(lit.length);
      weight = Float32Array.from({ length: count }, () => 0.35 + Math.random() * 0.65);
      for (let particle = 0; particle < count; particle += 1) {
        position[particle * 2] = assembled ? home[particle * 2] : Math.random() * columns;
        position[particle * 2 + 1] = assembled
          ? home[particle * 2 + 1]
          : rows + Math.random() * rows * 2;
      }
      image = context.createImageData(columns, rows);
    };

    const step = () => {
      let energy = 0;
      const gusting = Math.abs(pointer.vx) + Math.abs(pointer.vy) > 0.05;
      for (let particle = 0; particle < count; particle += 1) {
        const ix = particle * 2;
        const iy = ix + 1;
        let ax = (home[ix] - position[ix]) * SPRING;
        let ay = (home[iy] - position[iy]) * SPRING;
        if (gusting) {
          const dx = home[ix] - pointer.x;
          const band = Math.exp(-(dx * dx) / (GUST_BAND * GUST_BAND)) * weight[particle];
          ax += pointer.vx * band * 0.22;
          ay += (pointer.vy * 0.12 - Math.abs(pointer.vx) * 0.05) * band;
        }
        velocity[ix] = (velocity[ix] + ax) * DAMPING;
        velocity[iy] = (velocity[iy] + ay) * DAMPING;
        position[ix] += velocity[ix];
        position[iy] += velocity[iy];
        energy += Math.abs(velocity[ix]) + Math.abs(velocity[iy]);
      }
      pointer.vx *= GUST_DECAY;
      pointer.vy *= GUST_DECAY;
      return energy / Math.max(count, 1) + (gusting ? 1 : 0);
    };

    const draw = () => {
      const { data } = image;
      data.fill(0);
      for (let particle = 0; particle < count; particle += 1) {
        const x = Math.round(position[particle * 2]);
        const y = Math.round(position[particle * 2 + 1]);
        if (x >= 0 && y >= 0 && x < columns && y < rows) {
          const away = Math.hypot(x - home[particle * 2], y - home[particle * 2 + 1]);
          const color = away > 1.5 && bayerAt(x, y) < Math.min(1, away / 12) ? dim : ink;
          const offset = (y * columns + x) * 4;
          data.set(color, offset);
          data[offset + 3] = 255;
        }
      }
      context.putImageData(image, 0, 0);
    };

    const tick = (now: number) => {
      animationFrame = requestAnimationFrame(tick);
      if (now - lastFrame < FRAME_INTERVAL) {
        return;
      }
      lastFrame = now;
      const energy = step();
      draw();
      if (energy < 0.004) {
        cancelAnimationFrame(animationFrame);
        animationFrame = 0;
      }
    };

    const wake = () => {
      if (!animationFrame) {
        animationFrame = requestAnimationFrame(tick);
      }
    };

    const handleMove = (event: PointerEvent) => {
      const bounds = wrapper.getBoundingClientRect();
      const x = (event.clientX - bounds.left) / cssCell;
      const y = (event.clientY - bounds.top) / cssCell;
      const now = performance.now();
      if (now - pointer.time < 100) {
        const frames = Math.max(1, (now - pointer.time) / FRAME_INTERVAL);
        pointer.vx = Math.max(-6, Math.min(6, (x - pointer.x) / frames));
        pointer.vy = Math.max(-4, Math.min(4, (y - pointer.y) / frames));
      }
      pointer.x = x;
      pointer.y = y;
      pointer.time = now;
      wake();
    };

    const handleLeave = () => {
      pointer.time = 0;
    };

    const handleTheme = () => {
      [ink, dim] = readPalette();
      draw();
    };

    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && !assembled) {
        assembled = true;
        wake();
      }
    });
    const resizeObserver = new ResizeObserver(() => {
      sample();
      draw();
      if (assembled) {
        wake();
      }
    });
    const footer = wrapper.closest("footer") ?? wrapper;
    let disposed = false;
    const stopObservingTheme = observeTheme(handleTheme);

    const begin = async () => {
      await document.fonts.ready;
      if (disposed) {
        return;
      }
      sample();
      draw();
      wrapper.dataset.ready = "true";
      observer.observe(wrapper);
      resizeObserver.observe(wrapper);
      footer.addEventListener("pointermove", handleMove);
      footer.addEventListener("pointerleave", handleLeave);
    };
    // The footer sits far below the fold: its particles are sampled only once
    // it nears the viewport, not while the page loads.
    const near = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          near.disconnect();
          void begin();
        }
      },
      { rootMargin: "200px 0px" },
    );
    near.observe(wrapper);

    return () => {
      disposed = true;
      near.disconnect();
      cancelAnimationFrame(animationFrame);
      observer.disconnect();
      resizeObserver.disconnect();
      stopObservingTheme();
      footer.removeEventListener("pointermove", handleMove);
      footer.removeEventListener("pointerleave", handleLeave);
    };
  }, [text]);

  return (
    <p
      aria-hidden="true"
      className="dither-name font-pixel relative m-0 mt-[clamp(32px,5vw,72px)] text-[clamp(44px,10.6vw,168px)] leading-[0.82] tracking-[-0.03em] whitespace-nowrap text-[var(--text-primary)]"
      ref={wrapperRef}
    >
      {text}
      <canvas className="pointer-events-none absolute top-0 left-0" ref={canvasRef} />
    </p>
  );
};
