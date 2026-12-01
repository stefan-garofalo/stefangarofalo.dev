// Shared drawing kit for the article figures (see build.mjs). Each figure
// script calls figure(width, height, title) and then draws with the helpers
// below.
// Colours are the site's tokens (app/global.css): night by default, day when
// build.mjs sets FIGURE_THEME to "light". The article page shows the variant
// that matches the reader's theme.

const NS = "http://www.w3.org/2000/svg";
const PALETTES = {
  dark: {
    bg: "#0d0f11",
    deep: "#060708",
    strong: "#171a1e",
    text: "#eceef0",
    muted: "#959ca4",
    line: "#343d47",
    lineStrong: "#7d8994",
    route: "#f4f6f8",
    // The site accent (--accent): marks the lead role, its turns and the human gate.
    accent: "#b8a0d9",
    dim: "#4d5762",
  },
  light: {
    bg: "#e1e4e7",
    deep: "#eceef0",
    strong: "#d4d8dc",
    text: "#0a0b0d",
    muted: "#545a61",
    line: "#98a0a7",
    lineStrong: "#3b4248",
    route: "#0a0b0d",
    accent: "#72558f",
    dim: "#8d949b",
  },
};
const C = PALETTES[globalThis.FIGURE_THEME ?? "dark"];
const PX = 3;
const PIXEL = "'Geist Pixel', 'Geist Mono', monospace";
const MONO = "'Geist Mono', monospace";

let svg;

const el = (tag, attrs = {}, parent = svg) => {
  const node = document.createElementNS(NS, tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value !== undefined && value !== null) {
      node.setAttribute(key, value);
    }
  }
  parent.append(node);
  return node;
};

// Ordered 4x4 Bayer thresholds; level n lights the n lowest cells.
const BAYER_4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

const ditherPattern = (defs, id, level, color) => {
  const pattern = el(
    "pattern",
    { id, width: PX * 4, height: PX * 4, patternUnits: "userSpaceOnUse" },
    defs,
  );
  BAYER_4.forEach((threshold, index) => {
    if (threshold < level) {
      el(
        "rect",
        { x: (index % 4) * PX, y: Math.floor(index / 4) * PX, width: PX, height: PX, fill: color },
        pattern,
      );
    }
  });
};

const marker = (defs, id, color) => {
  const head = el(
    "marker",
    {
      id,
      markerWidth: 14,
      markerHeight: 14,
      refX: 11,
      refY: 7,
      orient: "auto-start-reverse",
      markerUnits: "userSpaceOnUse",
    },
    defs,
  );
  el("path", { d: "M2 1 L11 7 L2 13", fill: "none", stroke: color, "stroke-width": 2 }, head);
};

const figure = (width, height, title) => {
  svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
  svg.setAttribute("width", "100%");
  svg.setAttribute("shape-rendering", "crispEdges");
  svg.setAttribute("role", "img");
  svg.setAttribute("aria-label", title);
  document.body.append(svg);
  const defs = el("defs");
  ditherPattern(defs, "d-dim-2", 2, C.dim);
  ditherPattern(defs, "d-dim-4", 4, C.dim);
  ditherPattern(defs, "d-dim-8", 8, C.dim);
  ditherPattern(defs, "d-route-2", 2, C.route);
  ditherPattern(defs, "d-route-4", 4, C.route);
  ditherPattern(defs, "d-route-8", 8, C.route);
  ditherPattern(defs, "d-accent-2", 2, C.accent);
  ditherPattern(defs, "d-accent-4", 4, C.accent);
  ditherPattern(defs, "d-line-4", 4, C.line);
  ditherPattern(defs, "d-line-8", 8, C.line);
  marker(defs, "m-route", C.route);
  marker(defs, "m-accent", C.accent);
  marker(defs, "m-strong", C.lineStrong);
  marker(defs, "m-dim", C.dim);
  el("rect", { width, height, fill: C.bg });
  if (title) {
    text(48, 66, title, { size: 28, font: PIXEL, fill: C.text });
  }
  return svg;
};

const text = (x, y, value, options = {}) => {
  const {
    size = 16,
    font = MONO,
    fill = C.text,
    anchor = "start",
    weight,
    knockout = false,
    lineHeight = 1.35,
  } = options;
  const node = el("text", {
    x,
    y,
    fill,
    "font-family": font,
    "font-size": size,
    "font-weight": weight,
    "text-anchor": anchor,
    "shape-rendering": "geometricPrecision",
  });
  if (knockout) {
    node.setAttribute("stroke", C.bg);
    node.setAttribute("stroke-width", 8);
    node.setAttribute("paint-order", "stroke");
    node.setAttribute("stroke-linejoin", "round");
  }
  String(value)
    .split("\n")
    .forEach((line, index) => {
      el("tspan", { x, dy: index === 0 ? 0 : size * lineHeight }, node).textContent = line;
    });
  return node;
};

// A rectangle with pixel-notched corners, like the site's pixel buttons.
const notched = (x, y, w, h, n = PX * 2) =>
  `M${x + n} ${y} H${x + w - n} V${y + n} H${x + w} V${y + h - n} H${x + w - n} V${y + h} H${x + n} V${y + h - n} H${x} V${y + n} H${x + n} Z`;

const TONES = {
  route: { stroke: C.accent, fill: null, shadow: "url(#d-accent-4)", title: C.text },
  strong: { stroke: C.lineStrong, fill: null, shadow: "url(#d-line-8)", title: C.text },
  dim: { stroke: C.dim, fill: null, shadow: null, title: C.muted },
};

const box = (x, y, w, h, options = {}) => {
  const { title, sub, tone = "strong", dashed = false, titleSize = 20, subSize = 14 } = options;
  const look = TONES[tone];
  // A dithered drop shadow, offset by two pixels, marks the box that leads.
  if (look.shadow) {
    el("path", { d: notched(x + PX * 3, y + PX * 3, w, h), fill: look.shadow });
  }
  el("path", { d: notched(x, y, w, h), fill: C.bg });
  if (look.fill) {
    el("path", { d: notched(x, y, w, h), fill: look.fill });
  }
  el("path", {
    d: notched(x, y, w, h),
    fill: "none",
    stroke: look.stroke,
    "stroke-width": 2,
    "stroke-dasharray": dashed ? "6 6" : undefined,
  });
  if (title) {
    text(x + 20, y + 20 + titleSize * 0.8, title, {
      size: titleSize,
      font: PIXEL,
      fill: look.title,
    });
  }
  if (sub) {
    text(x + 20, y + 30 + titleSize + subSize, sub, { size: subSize, fill: C.muted });
  }
};

// A dashed outline that groups boxes: a repo, the Home Repo.
const frame = (x, y, w, h, label) => {
  el("rect", {
    x,
    y,
    width: w,
    height: h,
    fill: "none",
    stroke: C.line,
    "stroke-width": 2,
    "stroke-dasharray": "3 6",
  });
  if (label) {
    text(x + 14, y - 10, label, { size: 14, font: PIXEL, fill: C.muted });
  }
};

const chip = (x, y, label, options = {}) => {
  const { w = label.length * 9 + 44, tone = "strong" } = options;
  const look = TONES[tone];
  el("path", { d: notched(x, y, w, 38, PX), fill: C.deep, stroke: look.stroke, "stroke-width": 2 });
  // A page glyph with a folded corner, drawn in pixels.
  el("path", {
    d: `M${x + 12} ${y + 10} h7 l4 4 v14 h-11 Z`,
    fill: "none",
    stroke: C.muted,
    "stroke-width": 1.5,
  });
  text(x + 32, y + 24, label, { size: 14, fill: C.text });
  return w;
};

const STROKES = {
  route: { color: C.accent, marker: "url(#m-accent)" },
  white: { color: C.route, marker: "url(#m-route)" },
  strong: { color: C.lineStrong, marker: "url(#m-strong)" },
  dim: { color: C.dim, marker: "url(#m-dim)" },
};

const arrow = (points, options = {}) => {
  const { tone = "strong", dashed = false, dotted = false, head = true, tail = false } = options;
  const look = STROKES[tone];
  let dash;
  if (dashed) {
    dash = "8 7";
  } else if (dotted) {
    dash = "2 6";
  }
  el("polyline", {
    points: points.map(([px, py]) => `${px},${py}`).join(" "),
    fill: "none",
    stroke: look.color,
    "stroke-width": 2,
    "stroke-dasharray": dash,
    "marker-end": head ? look.marker : undefined,
    "marker-start": tail ? look.marker : undefined,
  });
};

// A decision or guard: a diamond with up to two centred lines.
const diamond = (cx, cy, r, label, tone = "white") => {
  el("path", {
    d: `M${cx} ${cy - r} L${cx + r} ${cy} L${cx} ${cy + r} L${cx - r} ${cy} Z`,
    fill: C.bg,
    stroke: STROKES[tone].color,
    "stroke-width": 2,
  });
  const lines = label.split("\n");
  lines.forEach((line, index) => {
    text(cx, cy + 5 + (index - (lines.length - 1) / 2) * 20, line, {
      size: 14,
      anchor: "middle",
      font: PIXEL,
    });
  });
};

const square = (x, y, size, fill) =>
  el("rect", { x: x - size / 2, y: y - size / 2, width: size, height: size, fill });

const legend = (x, y, items) => {
  let cursor = x;
  for (const { swatch, label } of items) {
    swatch(cursor, y);
    text(cursor + 30, y + 5, label, { size: 14, fill: C.muted });
    cursor += 30 + label.length * 8.6 + 40;
  }
};
