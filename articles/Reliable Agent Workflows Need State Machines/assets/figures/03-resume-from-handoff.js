// Resume from the handoff: the run crosses an invocation boundary through
// an accepted handoff, not through conversation memory.
figure(1200, 600, "Resume from the handoff");

const boundary = 620;
text(48, 130, "invocation 1", { size: 14, font: PIXEL, fill: C.muted });
text(boundary + 32, 130, "invocation 2", { size: 14, font: PIXEL, fill: C.muted });
el("line", {
  x1: boundary,
  x2: boundary,
  y1: 110,
  y2: 560,
  stroke: C.dim,
  "stroke-width": 2,
  "stroke-dasharray": "8 8",
});
text(boundary, 586, "the invocation ends here", { size: 13, fill: C.muted, anchor: "middle" });

// Invocation 1: implementation finishes and persists its handoff.
box(48, 170, 220, 90, { title: "Implementation", sub: "diff r1, tests pass", titleSize: 18 });
arrow(
  [
    [268, 215],
    [318, 215],
  ],
  { tone: "route" },
);

// The handoff as a record on disk.
const card = { x: 322, y: 160, w: 260, h: 250 };
el("path", {
  d: notched(card.x + PX * 3, card.y + PX * 3, card.w, card.h),
  fill: "url(#d-accent-4)",
});
el("path", {
  d: notched(card.x, card.y, card.w, card.h),
  fill: C.deep,
  stroke: C.accent,
  "stroke-width": 2,
});
text(card.x + 20, card.y + 36, "Accepted handoff", { size: 18, font: PIXEL });
const fields = [
  ["Phase", "implementation"],
  ["Status", "complete"],
  ["Scope", "change-184 @ r1"],
  ["Artifacts", "diff:r1"],
  ["Validation", "tests:r1"],
  ["Blockers", "none"],
];
fields.forEach(([key, value], index) => {
  const y = card.y + 76 + index * 28;
  text(card.x + 20, y, `${key}:`, { size: 13, fill: C.muted });
  text(card.x + 112, y, value, { size: 13, fill: C.text });
});

// Invocation 2: the router rechecks the evidence, then follows the edge.
arrow(
  [
    [card.x + card.w, 215],
    [boundary + 46, 215],
  ],
  { tone: "route" },
);
box(boundary + 50, 160, 250, 110, {
  title: "Router rechecks",
  sub: "evidence still\nmatches r1?",
  titleSize: 18,
  tone: "route",
});
arrow(
  [
    [boundary + 300, 215],
    [boundary + 360, 215],
  ],
  { tone: "route" },
);
text(boundary + 330, 203, "yes", { size: 12, fill: C.text, anchor: "middle" });
box(boundary + 364, 170, 168, 90, { title: "Review", sub: "gate starts", titleSize: 18 });

// What does not count as a checkpoint.
box(48, 450, 534, 86, {
  title: "Interrupted before the handoff?",
  sub: "partial work stays uncommitted; the router reselects the gate",
  tone: "dim",
  titleSize: 16,
  subSize: 13,
});
box(boundary + 50, 330, 482, 86, {
  title: "Evidence changed",
  sub: "stale evidence is dropped before any guard runs",
  tone: "dim",
  titleSize: 16,
  subSize: 13,
});
arrow(
  [
    [boundary + 175, 270],
    [boundary + 175, 326],
  ],
  { tone: "dim", dashed: true },
);
text(boundary + 187, 304, "no", { size: 12, fill: C.muted });
