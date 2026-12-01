// One Orchestrator turn: wake on an event, read disk, write the new state
// before acting, act, go idle. A repeated event finds its state already
// written and does nothing.
figure(1200, 600, "One Orchestrator turn");

const rowY = 150;
const rowH = 108;
const mid = rowY + rowH / 2;

box(48, rowY, 196, rowH, {
  title: "Event",
  sub: "Track update · PR\nchange · Worker\nresult · your reply",
  titleSize: 18,
  subSize: 12,
});
box(290, rowY, 196, rowH, { title: "Read disk", sub: "charter.md\nledger.md", titleSize: 18, subSize: 13 });

// Decision diamond.
const dx = 600;
const dr = 70;
el("path", {
  d: `M${dx} ${mid - dr} L${dx + dr} ${mid} L${dx} ${mid + dr} L${dx - dr} ${mid} Z`,
  fill: C.bg,
  stroke: C.route,
  "stroke-width": 2,
});
text(dx, mid - 6, "already", { size: 14, anchor: "middle", font: PIXEL });
text(dx, mid + 14, "handled?", { size: 14, anchor: "middle", font: PIXEL });

box(730, rowY, 196, rowH, { title: "Write ledger", sub: "new state first,\nthen act", titleSize: 18, subSize: 13, tone: "route" });
box(972, rowY, 180, rowH, { title: "Act", sub: "merge · spawn\nWorker · add N-item", titleSize: 18, subSize: 12 });

arrow([[244, mid], [286, mid]], { tone: "strong" });
arrow([[486, mid], [dx - dr - 4, mid]], { tone: "strong" });
arrow([[dx + dr, mid], [726, mid]], { tone: "route" });
text(dx + dr + 28, mid - 12, "no", { size: 13, fill: C.text, anchor: "middle", knockout: true });
arrow([[926, mid], [968, mid]], { tone: "route" });

// Idle, and the two ways into it.
const idleY = 410;
box(500, idleY, 200, 86, { title: "Idle", sub: "turn ends", titleSize: 20, tone: "route" });
arrow([[dx, mid + dr], [dx, idleY - 6]], { tone: "dim", dashed: true });
text(dx + 14, mid + dr + 44, "yes: duplicate,\nno-op", { size: 13, fill: C.muted });
arrow([[1062, rowY + rowH], [1062, idleY + 43], [706, idleY + 43]], { tone: "route" });
arrow([[500, idleY + 43], [146, idleY + 43], [146, rowY + rowH + 6]], { tone: "strong", dashed: true });
text(160, idleY + 30, "next event wakes it", { size: 13, fill: C.muted });

// The ledger write, kept on disk.
chip(730, 300, "ledger.md", { w: 148, tone: "dim" });
arrow([[828, rowY + rowH], [828, 296]], { tone: "dim", dotted: true });

text(48, 556, "Events are ordered by send time, so a late ping can't overwrite newer state.", {
  size: 14,
  fill: C.muted,
});
text(48, 580, "No polling, no sleep, no inline waits: Workers wait, the Orchestrator idles.", {
  size: 14,
  fill: C.muted,
});
