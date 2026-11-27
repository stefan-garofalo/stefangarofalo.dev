"use client";

import { useEffect, useRef } from "react";
import {
  bayerAt,
  buildKnockoutField,
  isDayTheme,
  isKnockoutSettle,
  observeTheme,
  pixelGridFor,
  prefersReducedMotion,
} from "../../../../modules/dither";
import type { Rgb } from "../../../../modules/dither";
import {
  createClearMask,
  createContourMask,
  createScratch,
  createSearch,
  createTerrain,
  DESKTOP_NODES,
  listWater,
  MOBILE_NODES,
  putColor,
  readMapPalette,
  renderRelief,
  ROUTE_LEGS,
  snapToLand,
} from "./engine";
import type { MapPalette, RouteNodeTemplate, Search, SearchScratch, Terrain } from "./engine";

const FRAME_INTERVAL = 1000 / 30;
const EXPLORED_LIFETIME = 1.3;
const FRONTIER_AGE = 0.07;
const LEG_PAUSE = 0.45;
const RUN_REST = 7;
const USER_REST = 10;

type Phase = "search" | "walk" | "pause" | "done";

type RouteMapMode = "hero" | "preview";

interface WorkflowMapProps {
  className?: string;
  mode?: RouteMapMode;
  seed: string;
}

interface Layer {
  clear: Float32Array;
  columns: number;
  contours: Uint8Array;
  cssCell: number;
  frame: Uint8ClampedArray;
  image: ImageData;
  nodes: number[];
  relief: Uint8ClampedArray;
  rows: number;
  scratch: SearchScratch;
  waterCells: Int32Array;
  templates: RouteNodeTemplate[];
  terrain: Terrain;
}

// Paint one cell, skipping cells off the map.
const plot = (layer: Layer, x: number, y: number, color: Rgb) => {
  if (x >= 0 && y >= 0 && x < layer.columns && y < layer.rows) {
    putColor(layer.frame, y * layer.columns + x, color);
  }
};

const square = (layer: Layer, center: number, radius: number, color: Rgb, ringOnly = false) => {
  const cx = center % layer.columns;
  const cy = Math.floor(center / layer.columns);
  for (let dy = -radius; dy <= radius; dy += 1) {
    for (let dx = -radius; dx <= radius; dx += 1) {
      if (!ringOnly || Math.abs(dx) === radius || Math.abs(dy) === radius) {
        plot(layer, cx + dx, cy + dy, color);
      }
    }
  }
};

const brackets = (layer: Layer, center: number, color: Rgb) => {
  const cx = center % layer.columns;
  const cy = Math.floor(center / layer.columns);
  for (let step = 0; step < 3; step += 1) {
    for (const [sx, sy] of [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ]) {
      for (const [x, y] of [
        [cx + sx * (5 - step), cy + sy * 5],
        [cx + sx * 5, cy + sy * (5 - step)],
      ]) {
        plot(layer, x, y, color);
      }
    }
  }
};

// Spread a dithered halo around a path so the route blooms like a glow.
const haloFor = (layer: Layer, path: number[], density: Float32Array) => {
  const { columns, rows } = layer;
  const touched: number[] = [];
  for (const cell of path) {
    const cx = cell % columns;
    const cy = Math.floor(cell / columns);
    for (let dy = -3; dy <= 3; dy += 1) {
      for (let dx = -3; dx <= 3; dx += 1) {
        const x = cx + dx;
        const y = cy + dy;
        if (x >= 0 && y >= 0 && x < columns && y < rows) {
          const index = y * columns + x;
          const value = 0.6 - Math.hypot(dx, dy) * 0.16;
          if (value > density[index]) {
            if (density[index] === 0) {
              touched.push(index);
            }
            density[index] = value;
          }
        }
      }
    }
  }
  return touched;
};

export const WorkflowMap = ({ className = "", mode = "hero", seed }: WorkflowMapProps) => {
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
    let knockTimer = 0;
    let knockField: Float32Array | null = null;
    const labelElements = [
      ...(labelsRef.current?.querySelectorAll<HTMLElement>("[data-node]") ?? []),
    ];
    let palette: MapPalette = readMapPalette();
    let layer: Layer | null = null;
    let phase: Phase = "done";
    let legIndex = 0;
    const isRunning = () => phase !== "done";
    let userTarget = -1;
    // The node the scripted run heads for; none while done or rerouting to a pin.
    const activeNode = () =>
      phase === "done" || userTarget >= 0 ? -1 : (ROUTE_LEGS[legIndex]?.to ?? -1);
    let search: Search | null = null;
    let path: number[] = [];
    let progress = 0;
    let waitUntil = 0;
    let agentCell = 0;
    let hoverCell = -1;
    let reached = new Set<number>();
    let trail: number[] = [];
    let haloCells: number[] = [];
    let haloDensity = new Float32Array();
    let exploredCells = new Int32Array();
    let exploredTimes = new Float32Array();
    let exploredStart = 0;
    let exploredEnd = 0;
    let animationFrame = 0;
    let lastFrame = 0;
    let lastHud = 0;
    let visible = true;
    let resizeTimer = 0;
    let clock = 0;

    const setHud = (state: string, detail: string) => {
      const hud = hudRef.current;
      if (!hud) {
        return;
      }
      const [stateElement, detailElement] = hud.children;
      stateElement.textContent = state;
      detailElement.textContent = detail;
    };

    const syncLabels = () => {
      if (!layer) {
        return;
      }
      const active = activeNode();
      for (const element of labelElements) {
        const index = Number(element.dataset.node);
        const template = layer.templates[index];
        const cell = layer.nodes[index];
        element.style.left = `${((cell % layer.columns) + 0.5) * layer.cssCell}px`;
        element.style.top = `${(Math.floor(cell / layer.columns) + 0.5) * layer.cssCell}px`;
        element.dataset.align = template.align;
        let state = reached.has(index) ? "done" : "idle";
        if (index === active) {
          state = "active";
        }
        element.dataset.state = state;
      }
    };

    const commitTrail = (cells: number[]) => {
      if (!layer) {
        return;
      }
      trail = [...trail, ...cells];
      haloCells = [...haloCells, ...haloFor(layer, cells, haloDensity)];
    };

    const legLabel = (index: number) => layer?.templates[index].label ?? "";

    const beginLeg = () => {
      if (!layer) {
        return;
      }
      const leg = ROUTE_LEGS[legIndex];
      search = createSearch(layer.terrain, layer.scratch, agentCell, layer.nodes[leg.to]);
      phase = "search";
      setHud(`A* ${legLabel(leg.from)} → ${legLabel(leg.to)}`, `guard: ${leg.guard}`);
      syncLabels();
    };

    const resetRun = () => {
      if (!layer) {
        return;
      }
      const length = layer.columns * layer.rows;
      trail = [];
      haloCells = [];
      haloDensity = new Float32Array(length);
      exploredCells = new Int32Array(length * 2);
      exploredTimes = new Float32Array(length * 2);
      exploredStart = 0;
      exploredEnd = 0;
      reached = new Set([0]);
      legIndex = 0;
      userTarget = -1;
      [agentCell] = layer.nodes;
      beginLeg();
    };

    const recordExplored = (cell: number) => {
      if (exploredEnd >= exploredCells.length) {
        exploredCells.copyWithin(0, exploredStart, exploredEnd);
        exploredTimes.copyWithin(0, exploredStart, exploredEnd);
        exploredEnd -= exploredStart;
        exploredStart = 0;
      }
      exploredCells[exploredEnd] = cell;
      exploredTimes[exploredEnd] = clock;
      exploredEnd += 1;
    };

    const finishLeg = () => {
      commitTrail(path);
      if (userTarget >= 0) {
        phase = "done";
        waitUntil = clock + USER_REST;
        setHud("Arrived at your pin", "click again to set a new goal");
        syncLabels();
        return;
      }
      reached.add(ROUTE_LEGS[legIndex].to);
      legIndex += 1;
      if (legIndex >= ROUTE_LEGS.length) {
        phase = "done";
        waitUntil = clock + RUN_REST;
        setHud("COMPLETE", "terminal guard satisfied");
      } else {
        phase = "pause";
        waitUntil = clock + LEG_PAUSE;
      }
      syncLabels();
    };

    const update = (delta: number) => {
      if (!layer) {
        return;
      }
      if (phase === "search" && search) {
        const budget = isStatic
          ? Infinity
          : layer.columns * layer.rows * (isHero ? 0.2 : 0.12) * delta;
        if (search.step(budget, recordExplored)) {
          path = search.path ?? [];
          progress = 0;
          phase = "walk";
        } else if (clock - lastHud > 0.12) {
          lastHud = clock;
          const hud = hudRef.current?.children[1];
          if (hud) {
            hud.textContent = `${search.explored.toLocaleString("en-US")} cells explored`;
          }
        }
      } else if (phase === "walk") {
        progress += isStatic ? Infinity : Math.max(40, layer.columns * 0.22) * delta;
        agentCell = path[Math.min(path.length - 1, Math.floor(progress))];
        if (progress >= path.length - 1) {
          finishLeg();
        }
      } else if (phase === "pause" && clock >= waitUntil) {
        beginLeg();
      } else if (phase === "done" && !isStatic && clock >= waitUntil) {
        resetRun();
      }
    };

    // A survey scan sweeps across the relief and lights every contour it
    // crosses; the water shimmers in dithered ripples.
    const drawAmbient = (current: Layer) => {
      const { frame, clear, columns, rows, contours, waterCells } = current;
      for (const cell of waterCells) {
        const x = cell % columns;
        const y = Math.floor(cell / columns);
        const wave =
          Math.sin(x * 0.19 + y * 0.43 - clock * 1.5) * Math.sin(x * 0.05 - y * 0.11 + clock * 0.6);
        if (wave > 0.55 && bayerAt(x, y) < (wave - 0.55) * 1.6 && bayerAt(x, y) >= clear[cell]) {
          putColor(frame, cell, palette.shimmer);
        }
      }
      const sweep = ((clock * 0.09) % 1.5) * (columns + rows) - rows;
      for (let row = 0; row < rows; row += 1) {
        const center = Math.floor(sweep + row * 0.45);
        for (let x = Math.max(0, center - 14); x <= Math.min(columns - 1, center); x += 1) {
          const cell = row * columns + x;
          const fade = (center - x) / 14;
          if (contours[cell] && bayerAt(x, row) >= clear[cell] && bayerAt(x, row) > fade) {
            putColor(frame, cell, fade < 0.15 ? palette.agent : palette.contourStrong);
          }
        }
      }
    };

    const drawExplored = (current: Layer) => {
      const { frame, clear, columns } = current;
      for (let entry = exploredStart; entry < exploredEnd; entry += 1) {
        const age = clock - exploredTimes[entry];
        if (age > EXPLORED_LIFETIME) {
          if (entry === exploredStart) {
            exploredStart += 1;
          }
        } else {
          const cell = exploredCells[entry];
          const threshold = bayerAt(cell % columns, Math.floor(cell / columns));
          if (threshold >= clear[cell]) {
            if (age < FRONTIER_AGE && threshold < 0.45) {
              putColor(frame, cell, palette.route);
            } else if (threshold < 0.32 * (1 - age / EXPLORED_LIFETIME)) {
              putColor(frame, cell, palette.routeDim);
            }
          }
        }
      }
    };

    const drawRoute = (current: Layer) => {
      const { frame, clear, columns } = current;
      for (const cell of haloCells) {
        const threshold = bayerAt(cell % columns, Math.floor(cell / columns));
        if (threshold < haloDensity[cell] && threshold >= clear[cell]) {
          putColor(frame, cell, palette.routeDim);
        }
      }
      // Routes give way to text: they fade out where the words knock out.
      for (const cell of trail) {
        if (clear[cell] < 0.6) {
          putColor(frame, cell, palette.route);
        }
      }
      if (phase === "walk") {
        const march = Math.floor(clock * 12);
        for (const [step, cell] of path.entries()) {
          if (clear[cell] < 0.6 && (step <= progress || (step + march) % 6 < 3)) {
            putColor(frame, cell, palette.route);
          }
        }
      }
    };

    const drawMarkers = (current: Layer) => {
      const blink = Math.floor(clock * 3) % 2 === 0;
      const target = activeNode();
      for (const [index, cell] of current.nodes.entries()) {
        const isTarget = index === target;
        square(current, cell, 4, palette.background);
        square(current, cell, 3, isTarget && blink ? palette.agent : palette.contourStrong, true);
        if (reached.has(index) || isTarget) {
          square(current, cell, 1, palette.route);
        }
      }
      if (userTarget >= 0) {
        square(current, userTarget, 2, blink ? palette.agent : palette.route, true);
      }
      if (hoverCell >= 0) {
        brackets(current, hoverCell, palette.agent);
      }
      if (current.clear[agentCell] < 0.6) {
        square(current, agentCell, 3, palette.background);
        square(current, agentCell, 2, blink ? palette.route : palette.agent, true);
        square(current, agentCell, 1, palette.agent);
      }
    };

    const draw = () => {
      if (!layer) {
        return;
      }
      layer.frame.set(layer.relief);
      if (!isStatic) {
        drawAmbient(layer);
      }
      drawExplored(layer);
      drawRoute(layer);
      drawMarkers(layer);
      canvasContext.putImageData(layer.image, 0, 0);
    };

    const runStatic = () => {
      resetRun();
      for (let guard = 0; guard < 100 && isRunning(); guard += 1) {
        update(1);
        clock += 1;
      }
      exploredStart = exploredEnd;
      draw();
    };

    // Rebuild the static relief for the current palette and knockout.
    const repaint = (current: Layer) => {
      if (knockField) {
        current.clear = createClearMask(current.columns, current.rows, knockField, isDayTheme());
      }
      current.relief = renderRelief(current.terrain, palette, current.clear);
      draw();
    };

    // Carve the title, labels and captions into the relief once they settle.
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

    // A preview card builds its map only once it scrolls into view, so the
    // cards below the hero cost nothing while the page loads.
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
      // Keep the running route when only the height moves a little, as when a
      // mobile browser's URL bar slides away during a scroll; a rebuild would
      // restart the search. The dissolve at the bottom hides any gap.
      const sameWidth = layer && layer.columns === columns && layer.cssCell === cssCell;
      if (layer && sameWidth && Math.abs(layer.rows - rows) <= layer.rows * 0.25) {
        syncLabels();
        syncKnockout();
        return;
      }
      canvas.width = columns;
      canvas.height = rows;
      canvas.style.width = `${grid.displayWidth}px`;
      canvas.style.height = `${grid.displayHeight}px`;
      const terrain = createTerrain(columns, rows, seed);
      const templates = bounds.width < 768 ? MOBILE_NODES : DESKTOP_NODES;
      const clear = createClearMask(columns, rows, null);
      const relief = renderRelief(terrain, palette, clear);
      const frame = new Uint8ClampedArray(relief.length);
      layer = {
        clear,
        columns,
        contours: createContourMask(terrain),
        cssCell,
        frame,
        image: new ImageData(frame, columns, rows),
        nodes: templates.map((node) => snapToLand(terrain, node.x, node.y)),
        relief,
        rows,
        scratch: createScratch(columns * rows),
        templates,
        terrain,
        waterCells: listWater(terrain),
      };
      if (isStatic) {
        runStatic();
      } else {
        resetRun();
        draw();
      }
      container.dataset.ready = "true";
      syncLabels();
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
      update(delta);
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
      if (x < 2 || y < 2 || x >= layer.columns - 2 || y >= layer.rows - 2) {
        return -1;
      }
      return y * layer.columns + x;
    };

    const isOnContent = (event: MouseEvent) =>
      event.target instanceof Element &&
      Boolean(event.target.closest("a, button, h1, [data-knockout]"));

    // Only a real tap or click reroutes: a press that turned into a scroll or a
    // drag must leave the running route alone.
    let press = { scrollY: 0, x: 0, y: 0 };
    const handlePress = (event: PointerEvent) => {
      press = { scrollY: window.scrollY, x: event.clientX, y: event.clientY };
    };

    const handleClick = (event: MouseEvent) => {
      const moved = Math.hypot(event.clientX - press.x, event.clientY - press.y) > 8;
      if (moved || window.scrollY !== press.scrollY) {
        return;
      }
      const cell = cellFromEvent(event);
      if (!layer || cell < 0 || isOnContent(event)) {
        return;
      }
      userTarget = cell;
      search = createSearch(layer.terrain, layer.scratch, agentCell, cell);
      phase = "search";
      setHud("A* rerouting to your pin", "guard: a reader asked");
      syncLabels();
      if (isStatic) {
        for (let guard = 0; guard < 10 && isRunning(); guard += 1) {
          update(1);
        }
        exploredStart = exploredEnd;
        draw();
      }
    };

    const handleMove = (event: PointerEvent) => {
      hoverCell = event.pointerType === "mouse" && !isOnContent(event) ? cellFromEvent(event) : -1;
    };

    const handleLeave = () => {
      hoverCell = -1;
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
      surface.addEventListener("pointermove", handleMove);
      surface.addEventListener("pointerleave", handleLeave);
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

    // The hero lays out in a task of its own, apart from the task that runs
    // every effect after hydration.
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
      surface.removeEventListener("pointermove", handleMove);
      surface.removeEventListener("pointerleave", handleLeave);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [mode, seed]);

  return (
    <div aria-hidden="true" className={`dither-canvas ${className}`.trim()} ref={containerRef}>
      <canvas ref={canvasRef} />
      {mode === "hero" ? (
        <>
          <div ref={labelsRef}>
            {DESKTOP_NODES.map((node, index) => (
              <span className="route-label" data-knockout="" data-node={index} key={node.label}>
                {node.label}
              </span>
            ))}
          </div>
          <p className="route-hud" data-knockout="box" ref={hudRef}>
            <span />
            <span />
          </p>
        </>
      ) : null}
    </div>
  );
};
