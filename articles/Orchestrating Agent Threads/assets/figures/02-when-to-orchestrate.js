// When to orchestrate: coupling across repos against size. Only one quadrant
// earns an Orchestrator, and a single thread can grow into it.
figure(1200, 660, "When to orchestrate");

const left = 190;
const top = 130;
const cell = { w: 320, h: 200 };

const quadrants = [
  { col: 0, row: 0, title: "Single thread", sub: "one large change,\none repo" },
  { col: 1, row: 0, title: "Orchestrator\n+ Tracks", sub: "", lead: true },
  { col: 0, row: 1, title: "Single thread", sub: "a small fix" },
  { col: 1, row: 1, title: "Single thread", sub: "four one-line\nversion bumps" },
];
for (const quadrant of quadrants) {
  const x = left + quadrant.col * cell.w;
  const y = top + quadrant.row * cell.h;
  if (quadrant.lead) {
    // Dither rises from the floor of the cell, leaving the words on black.
    el("rect", {
      x: x + 2,
      y: y + cell.h - 64,
      width: cell.w - 4,
      height: 32,
      fill: "url(#d-accent-2)",
    });
    el("rect", {
      x: x + 2,
      y: y + cell.h - 32,
      width: cell.w - 4,
      height: 30,
      fill: "url(#d-accent-4)",
    });
  }
  el("rect", {
    x,
    y,
    width: cell.w,
    height: cell.h,
    fill: "none",
    stroke: quadrant.lead ? C.accent : C.line,
    "stroke-width": 2,
  });
  text(x + 28, y + 50, quadrant.title, {
    size: quadrant.lead ? 24 : 20,
    font: PIXEL,
    fill: quadrant.lead ? C.text : C.muted,
    knockout: quadrant.lead,
  });
  text(x + 28, y + (quadrant.lead ? 116 : 92), quadrant.sub, {
    size: 14,
    fill: quadrant.lead ? C.text : C.muted,
    knockout: quadrant.lead,
  });
}

// Axes.
arrow(
  [
    [left, top + cell.h * 2 + 24],
    [left + cell.w * 2, top + cell.h * 2 + 24],
  ],
  { tone: "dim" },
);
text(left, top + cell.h * 2 + 56, "one scope", { size: 14, fill: C.muted });
text(left + cell.w * 2, top + cell.h * 2 + 56, "many scopes, cross-dependent", {
  size: 14,
  fill: C.muted,
  anchor: "end",
});
arrow(
  [
    [left - 24, top + cell.h * 2],
    [left - 24, top],
  ],
  { tone: "dim" },
);
text(left - 44, top + cell.h * 2, "small", { size: 14, fill: C.muted, anchor: "end" });
text(left - 44, top + 14, "large", { size: 14, fill: C.muted, anchor: "end" });
text(left - 44, top + cell.h + 6, "size", { size: 14, fill: C.text, anchor: "end", font: PIXEL });

// The escape hatch: a growing thread forks into a Track and becomes the
// Orchestrator.
square(left + 250, top + 300, 12, C.route);
text(left + 250, top + 336, "start here", { size: 13, fill: C.muted, anchor: "middle" });
arrow(
  [
    [left + 250, top + 290],
    [left + 250, top + 124],
    [left + cell.w + 24, top + 124],
  ],
  { tone: "route", dashed: true },
);
text(left + 262, top + 112, "fork into a Track", { size: 13, fill: C.text, knockout: true });

// Rules people try first, and why they fail.
const notesX = 880;
text(notesX, top + 6, "Rules that fail", { size: 18, font: PIXEL, fill: C.text });
const failures = [
  {
    rule: "count the PRs",
    why: "four one-line bumps beat\none cross-repo feature\nin a single thread",
  },
  { rule: "ask if it fits\nin context", why: "models can't estimate\ntheir own context use" },
];
failures.forEach((failure, index) => {
  const y = top + 56 + index * 168;
  const lines = failure.rule.split("\n");
  text(notesX, y, failure.rule, { size: 16, fill: C.muted });
  lines.forEach((line, lineIndex) => {
    const lineY = y - 5 + lineIndex * 16 * 1.35;
    el("line", {
      x1: notesX - 4,
      x2: notesX + line.length * 9.6 + 4,
      y1: lineY,
      y2: lineY,
      stroke: C.route,
      "stroke-width": 2,
    });
  });
  text(notesX, y + 26 + (lines.length - 1) * 22, failure.why, { size: 13, fill: C.muted });
});
