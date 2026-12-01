// The small coding graph from the guard table: topology with a repair cycle,
// each edge behind a guard on the current state.
figure(1200, 520, "Guards choose the next edge");

const rowY = 180;
const h = 70;
const mid = rowY + h / 2;
const nodes = {
  start: { x: 48, w: 110, title: "Start" },
  planning: { x: 270, w: 150, title: "Planning" },
  implementation: { x: 532, w: 210, title: "Implementation" },
  review: { x: 854, w: 130, title: "Review" },
};
for (const node of Object.values(nodes)) {
  box(node.x, rowY, node.w, h, { title: node.title, titleSize: 18 });
}
const right = (node) => node.x + node.w;

const guard = (from, to, label) => {
  arrow(
    [
      [right(from), mid],
      [to.x - 4, mid],
    ],
    { tone: "strong" },
  );
  text((right(from) + to.x) / 2, rowY - 34, label, { size: 12, fill: C.text, anchor: "middle" });
  arrow(
    [
      [(right(from) + to.x) / 2, rowY - 12],
      [(right(from) + to.x) / 2, mid - 6],
    ],
    {
      tone: "dim",
      dotted: true,
      head: false,
    },
  );
};
guard(nodes.start, nodes.planning, "accepted\ntask exists");
guard(nodes.planning, nodes.implementation, "plan accepted,\nevidence current");
guard(nodes.implementation, nodes.review, "implemented,\ntests pass");

// The repair cycle.
const reviewMid = nodes.review.x + nodes.review.w / 2;
const implMid = nodes.implementation.x + nodes.implementation.w / 2;
arrow(
  [
    [reviewMid, rowY + h],
    [reviewMid, rowY + h + 80],
    [implMid, rowY + h + 80],
    [implMid, rowY + h + 6],
  ],
  { tone: "route" },
);
text((reviewMid + implMid) / 2, rowY + h + 104, "blockers_found: back to implementation", {
  size: 13,
  fill: C.text,
  anchor: "middle",
});

// The terminal guard, then completion.
const dx = 1080;
diamond(dx, mid, 44, "terminal\nguard", "route");
arrow(
  [
    [right(nodes.review), mid],
    [dx - 48, mid],
  ],
  { tone: "route" },
);
text(dx, rowY - 34, "approved, every\nobligation fresh", {
  size: 12,
  fill: C.text,
  anchor: "middle",
});
arrow(
  [
    [dx, mid + 44],
    [dx, 370],
  ],
  { tone: "route" },
);
box(dx - 74, 374, 148, 56, { title: "Complete", titleSize: 17, tone: "route" });

text(
  48,
  488,
  "A suggested route can explain intent. It cannot create an edge or satisfy a guard.",
  {
    size: 14,
    fill: C.muted,
  },
);
