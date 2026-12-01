"use client";

import { useEffect, useRef } from "react";
import {
  bayerAt,
  buildKnockoutField,
  fbm,
  hashString,
  isDayTheme,
  isKnockoutSettle,
  observeTheme,
  pixelGridFor,
  prefersReducedMotion,
} from "../../../../modules/dither";
import type { Rgb } from "../../../../modules/dither";
import { createClearMask, putColor, readMapPalette } from "../workflow-map/engine";
import type { MapPalette } from "../workflow-map/engine";
import { createMesh, DESKTOP_LAYOUT, MOBILE_LAYOUT } from "./sim";
import type { Mesh, Packet, Track } from "./sim";

// The hero for the orchestration article: an Orchestrator idles at the centre
// of a mesh of Tracks, wakes for one short turn per message, and writes each
// event to a ledger. A click launches a Track; a click on a gated Track is the
// human go that lets it merge.

const FRAME_INTERVAL = 1000 / 30;
const LEDGER_LINES = 3;
const STATIC_SECONDS = 16;
const TRAIL = 10;
const TERRITORY = 34;

type SceneMode = "hero" | "preview";

interface ThreadMeshProps {
  className?: string;
  mode?: SceneMode;
  seed: string;
}

// The dithered ground of one repo around its node, computed once.
interface Territory {
  cells: Int32Array;
  density: Float32Array;
}

interface Layer {
  base: Uint8ClampedArray;
  clear: Float32Array;
  columns: number;
  cssCell: number;
  frame: Uint8ClampedArray;
  image: ImageData;
  mesh: Mesh;
  rows: number;
}

const STATE_LABEL = {
  gated: (track) => `gated, needs go N${track.need}`,
  gone: () => "",
  launching: () => "launching",
  ready: (track) => `ready #${track.pr}`,
  rolling: () => "deploying",
  stalled: () => "stalled",
  verified: () => "verified",
  working: () => "working",
} satisfies Record<Track["state"], (track: Track) => string>;

const labelState = (track: Track) => {
  if (track.state === "gated") {
    return "active";
  }
  if (track.state === "rolling" || track.state === "verified") {
    return "done";
  }
  return "idle";
};

export const ThreadMesh = ({ className = "", mode = "hero", seed }: ThreadMeshProps) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const hudRef = useRef<HTMLParagraphElement>(null);
  const labelsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    const canvasContext = canvas?.getContext("2d");
    if (!container || !canvas || !canvasContext) {
      return;
    }
    const isHero = mode === "hero";
    const isStatic = prefersReducedMotion();
    const surface = container.closest<HTMLElement>("[data-dither-surface]") ?? container;
    const labelRoot = labelsRef.current;
    const labels = new Map<number, HTMLSpanElement>();
    const territories = new Map<number, Territory>();
    let orchestratorLabel: HTMLSpanElement | null = null;
    let ledger: string[] = [];
    let palette: MapPalette = readMapPalette();
    let layer: Layer | null = null;
    let knockField: Float32Array | null = null;
    let knockTimer = 0;
    let animationFrame = 0;
    let lastFrame = 0;
    let visible = true;
    let resizeTimer = 0;
    let clock = 0;

    const plot = (current: Layer, x: number, y: number, color: Rgb) => {
      if (x >= 0 && y >= 0 && x < current.columns && y < current.rows) {
        putColor(current.frame, y * current.columns + x, color);
      }
    };

    const square = (
      current: Layer,
      center: number,
      radius: number,
      color: Rgb,
      ringOnly = false,
    ) => {
      const cx = center % current.columns;
      const cy = Math.floor(center / current.columns);
      for (let dy = -radius; dy <= radius; dy += 1) {
        for (let dx = -radius; dx <= radius; dx += 1) {
          if (!ringOnly || Math.abs(dx) === radius || Math.abs(dy) === radius) {
            plot(current, cx + dx, cy + dy, color);
          }
        }
      }
    };

    // A dithered glow, densest at the centre; ring > 0 draws a hollow band.
    const halo = (
      current: Layer,
      center: number,
      radius: number,
      density: number,
      ring = 0,
      color: Rgb = palette.routeDim,
    ) => {
      const { clear, columns, rows } = current;
      const cx = center % columns;
      const cy = Math.floor(center / columns);
      for (let dy = -radius; dy <= radius; dy += 1) {
        for (let dx = -radius; dx <= radius; dx += 1) {
          const x = cx + dx;
          const y = cy + dy;
          const distance = Math.hypot(dx, dy);
          if (x >= 0 && y >= 0 && x < columns && y < rows && distance <= radius) {
            const falloff = ring > 0 ? 1 - Math.abs(distance - ring) / 2.5 : 1 - distance / radius;
            const threshold = bayerAt(x, y);
            const index = y * columns + x;
            if (threshold < density * falloff && threshold >= clear[index]) {
              putColor(current.frame, index, color);
            }
          }
        }
      }
    };

    // The ledger and the open Needs-you items, newest line first.
    const syncHud = () => {
      const hud = hudRef.current;
      if (!hud || !layer) {
        return;
      }
      const needs = layer.mesh.needs();
      const spans = [...hud.children];
      spans[0].textContent =
        needs.length > 0
          ? `ledger.md · needs you: ${needs.map((need) => `N${need}`).join(", ")}`
          : "ledger.md · nothing needs you";
      for (let line = 0; line < LEDGER_LINES; line += 1) {
        spans[line + 1].textContent = ledger[line] ?? "";
      }
    };

    const placeLabel = (element: HTMLElement, cell: number, alignLeft: boolean) => {
      if (!layer) {
        return;
      }
      element.style.left = `${((cell % layer.columns) + 0.5) * layer.cssCell}px`;
      element.style.top = `${(Math.floor(cell / layer.columns) + 0.5) * layer.cssCell}px`;
      element.dataset.align = alignLeft ? "left" : "right";
    };

    const syncTrack = (track: Track) => {
      if (!labelRoot || !layer) {
        return;
      }
      let element = labels.get(track.id);
      if (track.state === "gone") {
        element?.remove();
        labels.delete(track.id);
        territories.delete(track.id);
        return;
      }
      if (!element) {
        element = document.createElement("span");
        element.className = "route-label mesh-label";
        labelRoot.append(element);
        labels.set(track.id, element);
        placeLabel(element, track.cell, track.cell % layer.columns > layer.columns * 0.7);
      }
      element.textContent = `${track.name} · ${STATE_LABEL[track.state](track)}`;
      element.dataset.state = labelState(track);
    };

    const onLedger = (line: string) => {
      ledger = [line, ...ledger].slice(0, LEDGER_LINES);
      syncHud();
    };

    // Background: a faint survey grid over dithered drift, carved by the
    // title knockout and dissolved at the bottom edge.
    const renderBase = (current: Layer) => {
      const { clear, columns, rows } = current;
      const base = new Uint8ClampedArray(columns * rows * 4);
      const offset = hashString(seed) * 100;
      for (let y = 0; y < rows; y += 1) {
        for (let x = 0; x < columns; x += 1) {
          const index = y * columns + x;
          const threshold = bayerAt(x, y);
          let color = palette.background;
          if (threshold >= clear[index]) {
            const drift = fbm(x * 0.014 + offset, y * 0.024);
            if (x % 12 === 0 && y % 12 === 0) {
              color = palette.contour;
            } else if (threshold < (drift - 0.5) * 0.9) {
              [, color] = palette.land;
            }
          }
          putColor(base, index, color);
        }
      }
      return base;
    };

    const territoryFor = (current: Layer, key: number, center: number, radius: number) => {
      const known = territories.get(key);
      if (known) {
        return known;
      }
      const { columns, rows } = current;
      const cx = center % columns;
      const cy = Math.floor(center / columns);
      const cells: number[] = [];
      const density: number[] = [];
      for (let dy = -radius; dy <= radius; dy += 1) {
        for (let dx = -radius; dx <= radius; dx += 1) {
          const x = cx + dx;
          const y = cy + dy;
          if (x >= 0 && y >= 0 && x < columns && y < rows) {
            const warp = (fbm(x * 0.07 + key * 3.1, y * 0.07) - 0.5) * 0.9;
            const value = 1 - Math.hypot(dx, dy) / radius + warp;
            if (value > 0) {
              cells.push(y * columns + x);
              density.push(Math.min(1, value));
            }
          }
        }
      }
      const territory = { cells: Int32Array.from(cells), density: Float32Array.from(density) };
      territories.set(key, territory);
      return territory;
    };

    // Each repo, the Home Repo included, sits on its own dithered ground with
    // a contour where it ends.
    const drawTerritory = (current: Layer, territory: Territory) => {
      const { clear, columns, frame } = current;
      for (const [entry, cell] of territory.cells.entries()) {
        const value = territory.density[entry];
        const x = cell % columns;
        const y = Math.floor(cell / columns);
        const threshold = bayerAt(x, y);
        if (threshold >= clear[cell]) {
          if (value < 0.05) {
            if ((x + y) % 2 === 0) {
              putColor(frame, cell, palette.contour);
            }
          } else if (threshold < value * 0.55) {
            putColor(frame, cell, value > 0.5 ? palette.land[3] : palette.land[2]);
          }
        }
      }
    };

    const drawLinks = (current: Layer) => {
      const { clear, frame } = current;
      for (const track of current.mesh.tracks) {
        for (const [step, cell] of track.path.entries()) {
          if (clear[cell] < 0.6) {
            const x = cell % current.columns;
            const y = Math.floor(cell / current.columns);
            if (bayerAt(x, y) < track.glow * 0.85) {
              putColor(frame, cell, palette.routeDim);
            } else if (step % 3 === 0) {
              putColor(frame, cell, palette.contour);
            }
          }
        }
      }
    };

    const drawPacket = (current: Layer, packet: Packet) => {
      const { path } = packet.track;
      const last = path.length - 1;
      const head = Math.min(last, Math.floor(packet.progress));
      const at = (step: number) => path[packet.outbound ? step : last - step];
      for (let back = 1; back <= TRAIL; back += 1) {
        const step = head - back;
        if (step >= 0) {
          const cell = at(step);
          const x = cell % current.columns;
          const y = Math.floor(cell / current.columns);
          if (current.clear[cell] < 0.6 && bayerAt(x, y) < 1 - back / TRAIL) {
            putColor(
              current.frame,
              cell,
              packet.kind === "worker" ? palette.contourStrong : palette.route,
            );
          }
        }
      }
      if (packet.kind === "worker") {
        square(current, at(head), 2, palette.background);
        square(current, at(head), 1, palette.contourStrong, true);
      } else {
        square(current, at(head), 1, palette.agent);
      }
    };

    const drawTrack = (current: Layer, track: Track, blink: boolean) => {
      const { cell } = track;
      switch (track.state) {
        case "working": {
          halo(current, cell, 7, 0.22);
          break;
        }
        case "gated": {
          // A gated Track waits on you, so it glows in the accent.
          halo(current, cell, 12, blink ? 0.5 : 0.32, 0, palette.agent);
          break;
        }
        case "rolling": {
          const radius = 3 + (((clock - track.ripple) * 9) % 9);
          halo(current, cell, 13, 0.5, radius);
          break;
        }
        default: {
          break;
        }
      }
      square(current, cell, 4, palette.background);
      const ringColor =
        track.state === "launching" || track.state === "stalled"
          ? palette.contour
          : palette.contourStrong;
      square(current, cell, 3, track.state === "gated" && blink ? palette.agent : ringColor, true);
      const cx = cell % current.columns;
      const cy = Math.floor(cell / current.columns);
      if (track.state === "working") {
        // A single pixel circles the ring while the Track works.
        const angle = clock * 3 + track.id;
        plot(
          current,
          cx + Math.round(Math.cos(angle) * 5),
          cy + Math.round(Math.sin(angle) * 5),
          palette.route,
        );
      } else if (track.state === "stalled") {
        for (let step = -2; step <= 2; step += 1) {
          plot(current, cx + step, cy + step, palette.contourStrong);
          plot(current, cx + step, cy - step, palette.contourStrong);
        }
      } else if (track.state === "verified" || track.state === "rolling") {
        square(current, cell, 1, palette.route);
      } else if (track.state === "ready" || track.state === "gated") {
        square(current, cell, 1, blink ? palette.route : palette.contourStrong);
      }
    };

    const drawOrchestrator = (current: Layer, wake: number) => {
      const cell = current.mesh.orchestratorCell;
      halo(current, cell, 20, 0.1 + wake * 0.5);
      // A turn lights the Orchestrator in the accent for a moment.
      if (wake > 0.05) {
        const { clear, columns } = current;
        const cx = cell % columns;
        const cy = Math.floor(cell / columns);
        for (let dy = -10; dy <= 10; dy += 1) {
          for (let dx = -10; dx <= 10; dx += 1) {
            const index = (cy + dy) * columns + cx + dx;
            const falloff = 1 - Math.hypot(dx, dy) / 10;
            const threshold = bayerAt(cx + dx + 64, cy + dy + 64);
            if (
              falloff > 0 &&
              threshold < wake * falloff * 0.9 &&
              threshold >= (clear[index] ?? 1)
            ) {
              putColor(current.frame, index, palette.agent);
            }
          }
        }
      }
      square(current, cell, 6, palette.background);
      square(current, cell, 5, palette.route, true);
      square(current, cell, 3, palette.contourStrong, true);
      square(current, cell, wake > 0.4 ? 2 : 1, palette.agent);
    };

    const syncOrchestratorLabel = (wake: number) => {
      if (orchestratorLabel) {
        const text = wake > 0.4 ? "orchestrator · awake" : "orchestrator · idle";
        if (orchestratorLabel.textContent !== text) {
          orchestratorLabel.textContent = text;
          orchestratorLabel.dataset.state = wake > 0.4 ? "done" : "idle";
        }
      }
    };

    const draw = () => {
      if (!layer) {
        return;
      }
      const blink = Math.floor(clock * 3) % 2 === 0;
      const wake = layer.mesh.wake();
      layer.frame.set(layer.base);
      // Ground scales down on small scenes such as the list card.
      const ground = Math.min(TERRITORY, Math.round(Math.min(layer.columns, layer.rows) * 0.16));
      drawTerritory(
        layer,
        territoryFor(layer, -1, layer.mesh.orchestratorCell, Math.round(ground * 1.25)),
      );
      for (const track of layer.mesh.tracks) {
        drawTerritory(layer, territoryFor(layer, track.id, track.cell, ground));
      }
      drawLinks(layer);
      for (const track of layer.mesh.tracks) {
        drawTrack(layer, track, blink || isStatic);
      }
      for (const packet of layer.mesh.packets) {
        drawPacket(layer, packet);
      }
      drawOrchestrator(layer, wake);
      canvasContext.putImageData(layer.image, 0, 0);
      syncOrchestratorLabel(wake);
    };

    const advance = (seconds: number) => {
      if (!layer) {
        return;
      }
      const step = 1 / 30;
      for (let elapsed = 0; elapsed < seconds; elapsed += step) {
        layer.mesh.step(step);
        clock += step;
      }
    };

    const repaint = (current: Layer) => {
      current.clear = createClearMask(current.columns, current.rows, knockField, isDayTheme());
      current.base = renderBase(current);
      draw();
    };

    const applyKnockout = () => {
      if (!layer || !isHero) {
        return;
      }
      knockField = buildKnockoutField(container, layer.columns, layer.rows, layer.cssCell);
      repaint(layer);
    };

    const syncKnockout = () => {
      window.clearTimeout(knockTimer);
      knockTimer = window.setTimeout(applyKnockout, 60);
    };

    let armed = isHero;
    const layout = () => {
      if (!armed) {
        return;
      }
      const bounds = container.getBoundingClientRect();
      if (bounds.width < 1 || bounds.height < 1) {
        return;
      }
      const grid = pixelGridFor(bounds.width, bounds.height);
      const { columns, rows } = grid;
      const cssCell = grid.displayWidth / columns;
      // A small height change (a mobile URL bar) keeps the running scene.
      if (
        layer &&
        layer.columns === columns &&
        layer.cssCell === cssCell &&
        Math.abs(layer.rows - rows) <= layer.rows * 0.25
      ) {
        syncKnockout();
        return;
      }
      canvas.width = columns;
      canvas.height = rows;
      canvas.style.width = `${grid.displayWidth}px`;
      canvas.style.height = `${grid.displayHeight}px`;
      for (const element of labels.values()) {
        element.remove();
      }
      labels.clear();
      territories.clear();
      ledger = [];
      const frame = new Uint8ClampedArray(columns * rows * 4);
      const meshLayout = isHero && bounds.width < 768 ? MOBILE_LAYOUT : DESKTOP_LAYOUT;
      const clear = createClearMask(columns, rows, null);
      const next: Layer = {
        base: new Uint8ClampedArray(frame.length),
        clear,
        columns,
        cssCell,
        frame,
        image: new ImageData(frame, columns, rows),
        mesh: createMesh(columns, rows, meshLayout, hashString(seed), {
          ledger: (line) => onLedger(line),
          track: (track) => (isHero ? syncTrack(track) : undefined),
        }),
        rows,
      };
      layer = next;
      if (isHero && labelRoot) {
        orchestratorLabel?.remove();
        orchestratorLabel = document.createElement("span");
        orchestratorLabel.className = "route-label mesh-label";
        labelRoot.append(orchestratorLabel);
        placeLabel(orchestratorLabel, next.mesh.orchestratorCell, false);
        orchestratorLabel.style.marginLeft = `${next.cssCell * 4}px`;
        for (const track of next.mesh.tracks) {
          syncTrack(track);
        }
      }
      next.base = renderBase(next);
      if (isStatic) {
        advance(STATIC_SECONDS);
      }
      syncHud();
      draw();
      container.dataset.ready = "true";
      syncKnockout();
    };

    const tick = (now: number) => {
      animationFrame = requestAnimationFrame(tick);
      if (now - lastFrame < FRAME_INTERVAL) {
        return;
      }
      const delta = Math.min(0.1, (now - lastFrame) / 1000);
      lastFrame = now;
      clock += delta;
      layer?.mesh.step(delta);
      draw();
    };

    const start = () => {
      if (isStatic || animationFrame || !visible || document.hidden) {
        return;
      }
      lastFrame = performance.now();
      animationFrame = requestAnimationFrame(tick);
    };

    const stop = () => {
      cancelAnimationFrame(animationFrame);
      animationFrame = 0;
    };

    const cellFromEvent = (event: MouseEvent) => {
      if (!layer) {
        return -1;
      }
      const bounds = container.getBoundingClientRect();
      const x = Math.floor((event.clientX - bounds.left) / layer.cssCell);
      const y = Math.floor((event.clientY - bounds.top) / layer.cssCell);
      if (x < 6 || y < 6 || x >= layer.columns - 6 || y >= layer.rows - 6) {
        return -1;
      }
      return y * layer.columns + x;
    };

    const isOnContent = (event: MouseEvent) =>
      event.target instanceof Element &&
      Boolean(event.target.closest("a, button, h1, [data-knockout]"));

    // Only a real tap or click acts: a press that became a scroll or a drag
    // leaves the scene alone.
    let press = { scrollY: 0, x: 0, y: 0 };
    const handlePress = (event: PointerEvent) => {
      press = { scrollY: window.scrollY, x: event.clientX, y: event.clientY };
    };

    const handleClick = (event: MouseEvent) => {
      const moved = Math.hypot(event.clientX - press.x, event.clientY - press.y) > 8;
      if (moved || window.scrollY !== press.scrollY || isOnContent(event)) {
        return;
      }
      const cell = cellFromEvent(event);
      if (!layer || cell < 0) {
        return;
      }
      if (layer.mesh.approveAt(cell) || layer.mesh.spawnAt(cell)) {
        syncHud();
        if (isStatic) {
          advance(6);
          draw();
        }
      }
    };

    const handleTheme = () => {
      palette = readMapPalette();
      if (layer) {
        repaint(layer);
      }
    };

    const handleResize = () => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(layout, 160);
    };

    const handleVisibility = () => {
      if (document.hidden) {
        stop();
      } else {
        start();
      }
    };

    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);
    const intersectionObserver = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible && !armed) {
        armed = true;
        layout();
      }
      if (visible) {
        start();
      } else {
        stop();
      }
    });
    intersectionObserver.observe(container);
    const stopObservingTheme = observeTheme(handleTheme);
    if (isHero) {
      surface.addEventListener("pointerdown", handlePress);
      surface.addEventListener("click", handleClick);
    }
    document.addEventListener("visibilitychange", handleVisibility);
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

    const firstLayout = window.setTimeout(() => {
      layout();
      start();
    }, 0);

    return () => {
      stop();
      window.clearTimeout(firstLayout);
      window.clearTimeout(resizeTimer);
      window.clearTimeout(knockTimer);
      document.removeEventListener("transitionend", settle);
      document.removeEventListener("animationend", settle);
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      stopObservingTheme();
      surface.removeEventListener("pointerdown", handlePress);
      surface.removeEventListener("click", handleClick);
      document.removeEventListener("visibilitychange", handleVisibility);
      for (const element of labels.values()) {
        element.remove();
      }
      orchestratorLabel?.remove();
    };
  }, [mode, seed]);

  return (
    <div aria-hidden="true" className={`dither-canvas ${className}`.trim()} ref={containerRef}>
      <canvas ref={canvasRef} />
      {mode === "hero" ? (
        <>
          <div ref={labelsRef} />
          <p className="route-hud mesh-hud" data-knockout="box" ref={hudRef}>
            <span />
            <span />
            <span />
            <span />
          </p>
        </>
      ) : null}
    </div>
  );
};
