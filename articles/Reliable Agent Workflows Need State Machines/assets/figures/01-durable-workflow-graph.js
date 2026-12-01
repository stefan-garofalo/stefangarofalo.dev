// The architecture: a definition declares the graph, one router derives
// state from accepted handoffs and picks a legal edge, and each gate owns its
// work and returns one outcome.
figure(1200, 660, "A Durable Workflow Graph");

// The definition.
box(48, 150, 250, 150, {
  title: "Definition",
  sub: "gates\nguarded edges\nterminal guard",
});
arrow(
  [
    [298, 240],
    [386, 240],
  ],
  { tone: "strong" },
);
text(342, 228, "routes", { size: 12, fill: C.muted, anchor: "middle" });

// The router.
box(390, 190, 220, 100, {
  title: "Router",
  sub: "derives state,\npicks one legal edge",
  tone: "route",
});

// Gates, each an actor-like boundary around its skills.
const gates = [
  { title: "Planning gate", outcome: "accepted" },
  { title: "Implementation gate", outcome: "implemented" },
  { title: "Review gate", outcome: "approved | blockers_found" },
];
arrow(
  [
    [610, 240],
    [680, 240],
  ],
  { tone: "route", head: false },
);
arrow(
  [
    [680, 168],
    [680, 408],
  ],
  { tone: "route", head: false },
);
gates.forEach((gate, index) => {
  const y = 120 + index * 120;
  box(740, y, 412, 96, { title: gate.title, sub: gate.outcome, titleSize: 18, subSize: 13 });
  chip(1060, y + 18, "skill", { w: 78 });
  arrow(
    [
      [680, y + 48],
      [736, y + 48],
    ],
    { tone: "route" },
  );
});
text(740, 106, "each gate owns its work and returns one outcome", { size: 12, fill: C.muted });

// Durable handoffs: the state the router reads back.
frame(470, 500, 682, 110, "durable handoffs");
chip(498, 536, "plan: accepted r1", { w: 196 });
chip(714, 536, "implemented r1", { w: 176 });
chip(910, 536, "review: blockers_found", { w: 226 });
arrow(
  [
    [946, 456],
    [946, 496],
  ],
  { tone: "strong", dashed: true },
);
text(960, 484, "persist a handoff", { size: 12, fill: C.muted });
arrow(
  [
    [640, 496],
    [640, 270],
    [614, 270],
  ],
  { tone: "dim", dotted: true },
);
text(628, 380, "accepted handoffs", { size: 12, fill: C.muted, anchor: "end" });
text(628, 396, "are the state", { size: 12, fill: C.muted, anchor: "end" });

// The terminal guard.
arrow(
  [
    [430, 290],
    [430, 470],
    [258, 470],
  ],
  { tone: "route" },
);
diamond(206, 470, 52, "terminal\nguard", "route");
arrow(
  [
    [206, 522],
    [206, 566],
  ],
  { tone: "route" },
);
box(126, 570, 160, 56, { title: "Complete", titleSize: 17, tone: "route" });
text(290, 494, "all obligations", { size: 12, fill: C.muted, anchor: "start" });
text(290, 510, "current", { size: 12, fill: C.muted, anchor: "start" });
