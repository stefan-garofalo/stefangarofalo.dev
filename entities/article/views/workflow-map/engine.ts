// Terrain, relief rendering and incremental A* for the dithered route map.
// The map shows the article's workflow as a real search: every leg is an A*
// run over the terrain, drawn while it expands.

import {
  bayerAt,
  fbm,
  hashString,
  KNOCKOUT_RADIUS,
  readColor,
  readRamp,
} from "../../../../modules/dither";
import type { Rgb } from "../../../../modules/dither";

type RouteNodeLabel = "START" | "PLAN" | "IMPLEMENT" | "REVIEW" | "COMPLETE";

export interface RouteNodeTemplate {
  align: "left" | "right";
  label: RouteNodeLabel;
  x: number;
  y: number;
}

// Fractions of the map, placed clear of the title in the lower left.
export const DESKTOP_NODES: RouteNodeTemplate[] = [
  { align: "right", label: "START", x: 0.08, y: 0.16 },
  { align: "right", label: "PLAN", x: 0.34, y: 0.3 },
  { align: "right", label: "IMPLEMENT", x: 0.6, y: 0.18 },
  { align: "left", label: "REVIEW", x: 0.8, y: 0.42 },
  { align: "left", label: "COMPLETE", x: 0.93, y: 0.8 },
];

export const MOBILE_NODES: RouteNodeTemplate[] = [
  { align: "right", label: "START", x: 0.14, y: 0.21 },
  { align: "left", label: "PLAN", x: 0.82, y: 0.28 },
  { align: "right", label: "IMPLEMENT", x: 0.2, y: 0.41 },
  { align: "left", label: "REVIEW", x: 0.8, y: 0.5 },
  { align: "left", label: "COMPLETE", x: 0.84, y: 0.63 },
];

// The transitions of the article's guard table, in the order one run takes.
export const ROUTE_LEGS = [
  { from: 0, guard: "accepted task exists", to: 1 },
  { from: 1, guard: "plan accepted, evidence current", to: 2 },
  { from: 2, guard: "implemented, tests pass", to: 3 },
  { from: 3, guard: "blockers_found", to: 2 },
  { from: 2, guard: "implemented, tests pass", to: 3 },
  { from: 3, guard: "approved, every obligation current", to: 4 },
] as const;

const SEA_LEVEL = 0.3;
const CONTOUR_BANDS = 15;
const HEURISTIC_WEIGHT = 1.3;
const NEIGHBOURS = [
  [-1, -1, Math.SQRT2],
  [0, -1, 1],
  [1, -1, Math.SQRT2],
  [-1, 0, 1],
  [1, 0, 1],
  [-1, 1, Math.SQRT2],
  [0, 1, 1],
  [1, 1, Math.SQRT2],
] as const;

export interface Terrain {
  columns: number;
  cost: Float32Array;
  heights: Float32Array;
  rows: number;
  shade: Float32Array;
  water: Uint8Array;
}

const normalise = (values: Float32Array) => {
  let minimum = Infinity;
  let maximum = -Infinity;
  for (const value of values) {
    minimum = Math.min(minimum, value);
    maximum = Math.max(maximum, value);
  }
  const range = Math.max(maximum - minimum, 1e-6);
  for (let index = 0; index < values.length; index += 1) {
    values[index] = (values[index] - minimum) / range;
  }
};

const elevationAt = (u: number, v: number, offset: number) => {
  const warpX = fbm(u * 0.8 + offset, v * 0.8, 2);
  const warpY = fbm(u * 0.8, v * 0.8 + offset + 5.2, 2);
  const base = fbm(u + warpX * 1.3 + offset, v + warpY * 1.3, 4);
  const ridged = 1 - Math.abs(fbm(u * 1.6 + offset * 2, v * 1.6, 3) * 2 - 1);
  return base * 0.72 + ridged * 0.28;
};

export const createTerrain = (columns: number, rows: number, seed: string): Terrain => {
  const length = columns * rows;
  const heights = new Float32Array(length);
  const offset = hashString(seed) * 400;
  const scale = 3.2 / Math.max(rows, columns * 0.5);
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      heights[row * columns + column] = elevationAt(column * scale, row * scale, offset);
    }
  }
  normalise(heights);

  const cost = new Float32Array(length);
  const shade = new Float32Array(length);
  const water = new Uint8Array(length);
  const slopeScale = Math.max(rows, columns * 0.5) / 40;
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const index = row * columns + column;
      const left = heights[row * columns + Math.max(0, column - 1)];
      const right = heights[row * columns + Math.min(columns - 1, column + 1)];
      const up = heights[Math.max(0, row - 1) * columns + column];
      const down = heights[Math.min(rows - 1, row + 1) * columns + column];
      const gx = (right - left) * slopeScale;
      const gy = (down - up) * slopeScale;
      const slope = Math.hypot(gx, gy);
      water[index] = heights[index] < SEA_LEVEL ? 1 : 0;
      shade[index] = Math.min(1, Math.max(0, 0.55 - (gx + gy) * 0.9));
      cost[index] = 1 + slope * slope * 26 + heights[index] * 0.8 + water[index] * 24;
    }
  }
  return { columns, cost, heights, rows, shade, water };
};

// The nearest dry, gentle cell to a fractional position.
export const snapToLand = (terrain: Terrain, fx: number, fy: number) => {
  const { columns, rows, water, cost } = terrain;
  const cx = Math.round(fx * (columns - 1));
  const cy = Math.round(fy * (rows - 1));
  let best = cy * columns + cx;
  let bestScore = Infinity;
  const radius = Math.max(6, Math.round(Math.min(columns, rows) * 0.08));
  for (let dy = -radius; dy <= radius; dy += 1) {
    for (let dx = -radius; dx <= radius; dx += 1) {
      const x = cx + dx;
      const y = cy + dy;
      if (x >= 2 && y >= 2 && x < columns - 2 && y < rows - 2) {
        const index = y * columns + x;
        const score = Math.hypot(dx, dy) * 0.6 + cost[index] * 2 + water[index] * 1000;
        if (score < bestScore) {
          bestScore = score;
          best = index;
        }
      }
    }
  }
  return best;
};

export interface SearchScratch {
  closed: Int32Array;
  g: Float32Array;
  open: Int32Array;
  parent: Int32Array;
  stamp: number;
}

export const createScratch = (length: number): SearchScratch => ({
  closed: new Int32Array(length),
  g: new Float32Array(length),
  open: new Int32Array(length),
  parent: new Int32Array(length),
  stamp: 0,
});

// A binary min-heap of cell indices keyed by f-score.
const createHeap = () => {
  const nodes: number[] = [];
  const keys: number[] = [];
  const swap = (a: number, b: number) => {
    [nodes[a], nodes[b]] = [nodes[b], nodes[a]];
    [keys[a], keys[b]] = [keys[b], keys[a]];
  };
  const push = (node: number, key: number) => {
    nodes.push(node);
    keys.push(key);
    let child = nodes.length - 1;
    while (child > 0) {
      const parent = Math.floor((child - 1) / 2);
      if (keys[parent] <= keys[child]) {
        break;
      }
      swap(parent, child);
      child = parent;
    }
  };
  const pop = () => {
    const [top] = nodes;
    const lastNode = nodes.pop() ?? 0;
    const lastKey = keys.pop() ?? 0;
    if (nodes.length > 0) {
      nodes[0] = lastNode;
      keys[0] = lastKey;
      let parent = 0;
      for (;;) {
        const left = parent * 2 + 1;
        const right = left + 1;
        let smallest = parent;
        if (left < nodes.length && keys[left] < keys[smallest]) {
          smallest = left;
        }
        if (right < nodes.length && keys[right] < keys[smallest]) {
          smallest = right;
        }
        if (smallest === parent) {
          break;
        }
        swap(parent, smallest);
        parent = smallest;
      }
    }
    return top;
  };
  return { pop, push, size: () => nodes.length };
};

export interface Search {
  explored: number;
  path: number[] | null;
  step: (budget: number, onExplore: (index: number) => void) => boolean;
}

export const createSearch = (
  terrain: Terrain,
  scratch: SearchScratch,
  start: number,
  goal: number,
): Search => {
  const { columns, rows, cost } = terrain;
  scratch.stamp += 1;
  const { stamp, g, parent, open, closed } = scratch;
  const goalX = goal % columns;
  const goalY = Math.floor(goal / columns);
  const heuristic = (index: number) => {
    const dx = Math.abs((index % columns) - goalX);
    const dy = Math.abs(Math.floor(index / columns) - goalY);
    return (Math.max(dx, dy) + (Math.SQRT2 - 1) * Math.min(dx, dy)) * HEURISTIC_WEIGHT;
  };
  const heap = createHeap();
  g[start] = 0;
  parent[start] = -1;
  open[start] = stamp;
  heap.push(start, heuristic(start));

  const search: Search = { explored: 0, path: null, step: () => false };

  const tracePath = () => {
    const path = [goal];
    let current = goal;
    while (current !== start) {
      current = parent[current];
      path.push(current);
    }
    search.path = path.toReversed();
  };

  const expand = (current: number) => {
    const x = current % columns;
    const y = Math.floor(current / columns);
    for (const [dx, dy, distance] of NEIGHBOURS) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx >= 0 && ny >= 0 && nx < columns && ny < rows) {
        const next = ny * columns + nx;
        const tentative = g[current] + distance * (cost[current] + cost[next]) * 0.5;
        if (closed[next] !== stamp && (open[next] !== stamp || tentative < g[next])) {
          g[next] = tentative;
          parent[next] = current;
          open[next] = stamp;
          heap.push(next, tentative + heuristic(next));
        }
      }
    }
  };

  search.step = (budget, onExplore) => {
    let remaining = budget;
    while (remaining > 0 && heap.size() > 0 && !search.path) {
      const current = heap.pop();
      if (closed[current] !== stamp) {
        closed[current] = stamp;
        search.explored += 1;
        remaining -= 1;
        onExplore(current);
        if (current === goal) {
          tracePath();
        } else {
          expand(current);
        }
      }
    }
    return search.path !== null;
  };

  return search;
};

export interface MapPalette {
  agent: Rgb;
  background: Rgb;
  contour: Rgb;
  contourStrong: Rgb;
  land: Rgb[];
  route: Rgb;
  routeDim: Rgb;
  shimmer: Rgb;
  water: Rgb[];
}

export const readMapPalette = (): MapPalette => {
  const styles = getComputedStyle(document.documentElement);
  return {
    agent: readColor(styles, "--agent"),
    background: readColor(styles, "--background"),
    contour: readColor(styles, "--contour"),
    contourStrong: readColor(styles, "--contour-strong"),
    land: readRamp(styles, "--land", 4),
    route: readColor(styles, "--route"),
    routeDim: readColor(styles, "--route-dim"),
    shimmer: readColor(styles, "--shimmer"),
    water: readRamp(styles, "--water", 3),
  };
};

export const putColor = (pixels: Uint8ClampedArray, index: number, color: Rgb) => {
  pixels.set(color, index * 4);
  pixels[index * 4 + 3] = 255;
};

const rampColor = (ramp: Rgb[], value: number, threshold: number) => {
  const scaled = Math.min(0.999, Math.max(0, value)) * (ramp.length - 1);
  const lower = Math.floor(scaled);
  return ramp[scaled - lower > threshold ? lower + 1 : lower];
};

const isContour = (terrain: Terrain, index: number) => {
  const { columns, heights } = terrain;
  const band = Math.floor(heights[index] * CONTOUR_BANDS);
  const right = index % columns < columns - 1 ? heights[index + 1] : heights[index];
  const down = heights[index + columns] ?? heights[index];
  if (band !== Math.floor(right * CONTOUR_BANDS)) {
    return band;
  }
  if (band !== Math.floor(down * CONTOUR_BANDS)) {
    return band;
  }
  return -1;
};

const landColor = (terrain: Terrain, palette: MapPalette, index: number, threshold: number) => {
  const contourBand = isContour(terrain, index);
  if (contourBand >= 0) {
    if (contourBand % 5 === 0) {
      return palette.contourStrong;
    }
    if (threshold < 0.8) {
      return palette.contour;
    }
  }
  const elevation = (terrain.heights[index] - SEA_LEVEL) / (1 - SEA_LEVEL);
  const value = 0.12 + terrain.shade[index] * 0.55 + elevation * 0.3;
  return rampColor(palette.land, value, threshold);
};

const waterColor = (terrain: Terrain, palette: MapPalette, index: number, threshold: number) => {
  const { columns, water, heights } = terrain;
  const shore =
    !water[index - 1] || !water[index + 1] || !water[index - columns] || !water[index + columns];
  if (shore) {
    return palette.contour;
  }
  const depth = 1 - heights[index] / SEA_LEVEL;
  return rampColor(palette.water, 1 - depth * 1.4, threshold);
};

// Contour cells (1) and index contours (2), for the survey scan to light up.
export const createContourMask = (terrain: Terrain) => {
  const mask = new Uint8Array(terrain.columns * terrain.rows);
  for (let index = 0; index < mask.length; index += 1) {
    if (!terrain.water[index]) {
      const band = isContour(terrain, index);
      if (band >= 0) {
        mask[index] = band % 5 === 0 ? 2 : 1;
      }
    }
  }
  return mask;
};

export const listWater = (terrain: Terrain) => {
  const cells: number[] = [];
  for (const [index, wet] of terrain.water.entries()) {
    if (wet) {
      cells.push(index);
    }
  }
  return Int32Array.from(cells);
};

// The static relief: hypsometric dither, hill shade, contours and water.
export const renderRelief = (terrain: Terrain, palette: MapPalette, clear: Float32Array) => {
  const { columns, rows, water } = terrain;
  const pixels = new Uint8ClampedArray(columns * rows * 4);
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const index = row * columns + column;
      const threshold = bayerAt(column, row);
      let color = water[index]
        ? waterColor(terrain, palette, index, threshold)
        : landColor(terrain, palette, index, threshold);
      if (threshold < clear[index]) {
        color = palette.background;
      }
      putColor(pixels, index, color);
    }
  }
  return pixels;
};

const smoothstep = (edge0: number, edge1: number, value: number) => {
  const amount = Math.min(1, Math.max(0, (value - edge0) / (edge1 - edge0)));
  return amount * amount * (3 - 2 * amount);
};

// How strongly each cell dissolves into the page: the dither thins toward the
// knocked-out text and parts in a crisp halo around each letter; the bottom
// edge dissolves into the page.
export const createClearMask = (
  columns: number,
  rows: number,
  knockout: Float32Array | null,
  day = false,
) => {
  const falloff = day ? 1.3 : 2.2;
  const strength = day ? 1 : 0.86;
  const clear = new Float32Array(columns * rows);
  for (let row = 0; row < rows; row += 1) {
    const bottom = smoothstep(rows * 0.9, rows, row);
    for (let column = 0; column < columns; column += 1) {
      const index = row * columns + column;
      let amount = bottom;
      if (knockout) {
        const distance = knockout[index];
        const halo = 1 - smoothstep(0.8, 2.6, distance);
        const zone = (1 - smoothstep(1.5, KNOCKOUT_RADIUS, distance)) ** falloff * strength;
        amount = Math.max(amount, halo, zone);
      }
      clear[index] = amount;
    }
  }
  return clear;
};
