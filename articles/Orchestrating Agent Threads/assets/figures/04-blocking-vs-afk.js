// The same hour twice. A blocking question stalls every Track behind it; the
// AFK loop parks one item in Needs you and keeps the rest moving.
figure(1200, 800, "One question, two loops");

const x0 = 250;
const x1 = 1150;
const minutes = 60;
const at = (minute) => x0 + ((x1 - x0) * minute) / minutes;
const laneH = 48;
const lanes = ["orchestrator", "web-app", "auth-sdk", "billing-worker"];

const SEGMENT = {
  work: { fill: "url(#d-line-8)", stroke: C.lineStrong },
  wait: { fill: "url(#d-dim-2)", stroke: C.dim, dash: "4 4" },
  roll: { fill: "url(#d-route-2)", stroke: C.route },
  block: { fill: "url(#d-dim-8)", stroke: C.lineStrong },
};

const segment = (laneTop, from, to, kind, label) => {
  const look = SEGMENT[kind];
  const y = laneTop + 10;
  const h = laneH - 20;
  el("rect", { x: at(from), y, width: at(to) - at(from), height: h, fill: C.bg });
  el("rect", { x: at(from), y, width: at(to) - at(from), height: h, fill: look.fill });
  el("rect", {
    x: at(from),
    y,
    width: at(to) - at(from),
    height: h,
    fill: "none",
    stroke: look.stroke,
    "stroke-width": 1.5,
    "stroke-dasharray": look.dash,
  });
  if (label) {
    text(at(from) + 8, y + h / 2 + 5, label, { size: 12, fill: C.text, knockout: true });
  }
};

const tick = (laneTop, minute) => {
  el("rect", { x: at(minute) - 3, y: laneTop + 6, width: 7, height: laneH - 12, fill: C.accent });
};

const event = (laneTop, minute, label) => {
  square(at(minute), laneTop + laneH / 2, 9, C.route);
  if (label) {
    text(at(minute) + 12, laneTop + laneH / 2 + 5, label, { size: 12, fill: C.text });
  }
};

const panel = (top, heading, note, draw) => {
  text(48, top, heading, { size: 18, font: PIXEL, fill: C.text });
  text(48, top + 24, note, { size: 13, fill: C.muted });
  const lanesTop = top + 56;
  lanes.forEach((lane, index) => {
    const laneTop = lanesTop + index * laneH;
    el("line", {
      x1: x0,
      x2: x1,
      y1: laneTop + laneH / 2,
      y2: laneTop + laneH / 2,
      stroke: C.line,
      "stroke-width": 1,
      "stroke-dasharray": "2 6",
    });
    text(x0 - 20, laneTop + laneH / 2 + 5, lane, {
      size: 14,
      font: PIXEL,
      fill: index === 0 ? C.text : C.muted,
      anchor: "end",
    });
  });
  draw((index) => lanesTop + index * laneH);
};

// Blocking.
panel(
  116,
  "Blocking",
  "The Orchestrator asks web-app's question inline and waits for you.",
  (lane) => {
    segment(lane(1), 0, 6, "work");
    segment(lane(0), 6, 48, "block", "asks you inline, waits for the answer");
    segment(lane(1), 6, 48, "wait", "question sent · blocked");
    segment(lane(1), 49, 60, "work");
    segment(lane(2), 0, 14, "work");
    segment(lane(2), 14, 49, "wait", "ready #18 · unread");
    segment(lane(2), 50, 60, "roll", "merge, deploy");
    segment(lane(3), 0, 27, "work");
    segment(lane(3), 27, 50, "wait", "ready #7 · unread");
    segment(lane(3), 51, 60, "roll");
    for (const minute of [48, 49, 50, 51]) {
      tick(lane(0), minute);
    }
  },
);

// AFK.
panel(430, "AFK loop", "The question becomes N1 in Needs you. Only web-app waits.", (lane) => {
  segment(lane(1), 0, 6, "work");
  segment(lane(1), 6, 48, "wait", "ready #42 · gated, waits for go N1");
  segment(lane(1), 49, 60, "roll", "merge, deploy");
  segment(lane(2), 0, 14, "work");
  segment(lane(2), 14, 27, "roll", "merge · deploy · e2e");
  square(at(14), lane(2) + laneH / 2, 9, C.route);
  event(lane(2), 27, "verified");
  segment(lane(3), 0, 27, "work");
  segment(lane(3), 27, 41, "roll", "merge · deploy · e2e");
  square(at(27), lane(3) + laneH / 2, 9, C.route);
  event(lane(3), 41, "verified");
  for (const minute of [6, 14, 15, 22, 27, 28, 35, 41, 48, 49]) {
    tick(lane(0), minute);
  }
});

// Time axis and legend.
const axisY = 720;
el("line", { x1: x0, x2: x1, y1: axisY, y2: axisY, stroke: C.dim, "stroke-width": 2 });
for (let minute = 0; minute <= minutes; minute += 10) {
  el("line", {
    x1: at(minute),
    x2: at(minute),
    y1: axisY,
    y2: axisY + 8,
    stroke: C.dim,
    "stroke-width": 2,
  });
  text(at(minute), axisY + 28, minute === minutes ? "60 min" : String(minute), {
    size: 13,
    fill: C.muted,
    anchor: "middle",
  });
}
const swatch = (kind) => (x, y) => {
  const look = SEGMENT[kind];
  el("rect", {
    x,
    y: y - 8,
    width: 20,
    height: 16,
    fill: look.fill,
    stroke: look.stroke,
    "stroke-width": 1.5,
  });
};
legend(48, 776, [
  { swatch: swatch("work"), label: "Track working" },
  { swatch: swatch("wait"), label: "waiting" },
  { swatch: swatch("roll"), label: "merge and rollout" },
  {
    swatch: (x, y) => el("rect", { x: x + 6, y: y - 8, width: 7, height: 16, fill: C.accent }),
    label: "one short turn",
  },
]);
