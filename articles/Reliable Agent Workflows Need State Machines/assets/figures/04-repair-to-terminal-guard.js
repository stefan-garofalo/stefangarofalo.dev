// Repair before completion: a blocker sends the run back through
// implementation as revision r2, stale evidence drops out, and the terminal
// guard checks every obligation against r2.
figure(1200, 700, "Repair before completion");

const rowY = 130;
const h = 76;
const mid = rowY + h / 2;
box(48, rowY, 150, h, { title: "Review r1", sub: "blocker R-17", titleSize: 18 });
box(298, rowY, 210, h, {
  title: "Implementation r2",
  sub: "keeps the optional field",
  titleSize: 18,
  subSize: 12,
});
box(608, rowY, 150, h, { title: "Review r2", sub: "approved", titleSize: 18 });
diamond(880, mid, 56, "terminal\nguard", "route");
box(1012, rowY + 10, 140, 56, { title: "Complete", titleSize: 17, tone: "route" });
arrow(
  [
    [198, mid],
    [294, mid],
  ],
  { tone: "route" },
);
text(246, mid - 12, "repair", { size: 12, fill: C.text, anchor: "middle", knockout: true });
arrow(
  [
    [508, mid],
    [604, mid],
  ],
  { tone: "strong" },
);
text(556, mid - 12, "tests pass", { size: 12, fill: C.text, anchor: "middle", knockout: true });
arrow(
  [
    [758, mid],
    [820, mid],
  ],
  { tone: "strong" },
);
arrow(
  [
    [936, mid],
    [1008, mid],
  ],
  { tone: "route" },
);

// Evidence after r2: what carries forward and what goes stale.
text(48, 300, "Evidence after r2", { size: 18, font: PIXEL });
const colX = { artifact: 48, r1: 230, r2: 420 };
text(colX.r1, 336, "tied to r1", { size: 13, fill: C.muted });
text(colX.r2, 336, "tied to r2", { size: 13, fill: C.muted });
const rows = [
  { artifact: "plan", r1: "accepted", r2: "revalidated", carried: true },
  { artifact: "code", r1: "diff r1", r2: "diff r2" },
  { artifact: "tests", r1: "pass r1", r2: "pass r2" },
  { artifact: "review", r1: "blockers", r2: "approved" },
];
rows.forEach((row, index) => {
  const y = 380 + index * 52;
  el("line", { x1: 48, x2: 620, y1: y + 18, y2: y + 18, stroke: C.line, "stroke-width": 1 });
  text(colX.artifact, y, row.artifact, { size: 15, font: PIXEL });
  text(colX.r1, y, row.r1, { size: 14, fill: row.carried ? C.text : C.dim });
  if (!row.carried) {
    el("line", {
      x1: colX.r1 - 4,
      x2: colX.r1 + row.r1.length * 8.4 + 4,
      y1: y - 5,
      y2: y - 5,
      stroke: C.dim,
      "stroke-width": 2,
    });
  }
  square(colX.r2 - 14, y - 5, 8, C.accent);
  text(colX.r2, y, row.r2, { size: 14, fill: C.text });
});
text(48, 600, "A new revision invalidates evidence only where", { size: 13, fill: C.muted });
text(48, 620, "its artifact or a dependency changed.", { size: 13, fill: C.muted });

// The terminal guard's checklist.
const checks = [
  "plan still accepted",
  "implementation and tests match r2",
  "review approves r2",
  "no blocker open",
];
frame(700, 300, 452, 250, "terminal guard checks");
checks.forEach((check, index) => {
  const y = 350 + index * 48;
  el("rect", {
    x: 724,
    y: y - 14,
    width: 18,
    height: 18,
    fill: "none",
    stroke: C.accent,
    "stroke-width": 2,
  });
  el("path", { d: `M728 ${y - 5} l4 4 l7 -9`, fill: "none", stroke: C.accent, "stroke-width": 2 });
  text(758, y, check, { size: 14, fill: C.text });
});
arrow(
  [
    [880, 300],
    [880, mid + 60],
  ],
  { tone: "route", dotted: true },
);
text(48, 668, "Completion stays unreachable until every obligation is current.", {
  size: 14,
  fill: C.text,
});
