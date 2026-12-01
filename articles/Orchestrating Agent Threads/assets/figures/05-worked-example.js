// The worked example as a sequence: a gated web-app PR waits for you while
// auth-sdk merges, deploys and verifies on its own.
figure(1200, 850, "A gate and a merge, in parallel");

const columns = [
  { key: "you", label: "You", x: 110 },
  { key: "orch", label: "Orchestrator", x: 330, lead: true },
  { key: "ledger", label: "ledger.md", x: 560 },
  { key: "web", label: "web-app", x: 760 },
  { key: "auth", label: "auth-sdk", x: 935 },
  { key: "worker", label: "Worker", x: 1100 },
];
const x = Object.fromEntries(columns.map((column) => [column.key, column.x]));
const headY = 110;
const firstRow = 210;
const step = 54;
const lastY = 800;

for (const column of columns) {
  el("line", {
    x1: column.x,
    x2: column.x,
    y1: headY + 52,
    y2: lastY,
    stroke: C.line,
    "stroke-width": 2,
    "stroke-dasharray": "2 6",
  });
  const w = column.label.length * 11 + 40;
  box(column.x - w / 2, headY, w, 52, { tone: column.lead ? "route" : "strong" });
  text(column.x, headY + 33, column.label, { size: 17, font: PIXEL, anchor: "middle" });
}

const rows = [
  { from: "web", to: "orch", label: "ready #42 @ 9f8e7d6", tone: "strong", dashed: true },
  { from: "orch", to: "ledger", label: "web-app: gated (N1)", tone: "dim", dotted: true },
  { from: "orch", to: "you", label: "Needs you · N1", tone: "route" },
  { divider: "ten minutes later" },
  { from: "auth", to: "orch", label: "ready #18 @ a1b2c3d", tone: "strong", dashed: true },
  { self: "orch", label: "CI green on a1b2c3d, head unchanged: merge" },
  { from: "orch", to: "worker", label: "watch the staging deploy", tone: "route" },
  { from: "worker", to: "orch", label: "staging live", tone: "strong", dashed: true },
  { from: "orch", to: "worker", label: "run e2e against staging", tone: "route" },
  { from: "worker", to: "orch", label: "e2e passed", tone: "strong", dashed: true },
  { from: "orch", to: "ledger", label: "auth-sdk: verified", tone: "dim", dotted: true },
];

rows.forEach((row, index) => {
  const y = firstRow + index * step;
  if (row.divider) {
    el("line", {
      x1: 48,
      x2: 1152,
      y1: y,
      y2: y,
      stroke: C.dim,
      "stroke-width": 1,
      "stroke-dasharray": "8 8",
    });
    text(600, y + 5, row.divider, { size: 13, fill: C.muted, anchor: "middle", knockout: true });
    return;
  }
  if (row.self) {
    const sx = x[row.self];
    arrow(
      [
        [sx + 8, y - 12],
        [sx + 48, y - 12],
        [sx + 48, y + 12],
        [sx + 12, y + 12],
      ],
      { tone: "route" },
    );
    text(sx + 60, y + 5, row.label, { size: 13, fill: C.text });
    return;
  }
  const from = x[row.from];
  const to = x[row.to];
  const direction = Math.sign(to - from);
  arrow(
    [
      [from + direction * 8, y],
      [to - direction * 8, y],
    ],
    {
      tone: row.tone,
      dashed: row.dashed,
      dotted: row.dotted,
    },
  );
  text((from + to) / 2, y - 10, row.label, {
    size: 13,
    fill: C.text,
    anchor: "middle",
    knockout: true,
  });
});

// N1 stays open on your side for the whole sequence.
const n1Top = firstRow + 2 * step + 12;
el("rect", {
  x: x.you - 9,
  y: n1Top,
  width: 18,
  height: lastY - n1Top - 40,
  fill: "url(#d-accent-4)",
});
el("rect", {
  x: x.you - 9,
  y: n1Top,
  width: 18,
  height: lastY - n1Top - 40,
  fill: "none",
  stroke: C.accent,
  "stroke-width": 1.5,
});
text(x.you, lastY - 12, "N1 still waits", {
  size: 13,
  fill: C.text,
  anchor: "middle",
  knockout: true,
});
