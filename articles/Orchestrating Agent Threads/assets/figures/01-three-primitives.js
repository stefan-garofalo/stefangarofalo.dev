// Three primitives: one Orchestrator in the Home Repo, one Track per repo
// scope, short-lived Workers under both.
figure(1200, 680, "Three primitives");

// Home Repo with the Orchestrator and its two files.
frame(48, 120, 422, 480, "home repo");
box(76, 150, 360, 112, {
  title: "Orchestrator",
  sub: "long lived · routes events,\nmerges, rollouts, reports",
  tone: "route",
});
arrow(
  [
    [166, 262],
    [166, 318],
  ],
  { tone: "dim", dotted: true, tail: true },
);
arrow(
  [
    [346, 262],
    [346, 318],
  ],
  { tone: "dim", dotted: true, tail: true },
);
text(256, 296, "read every turn", { size: 13, fill: C.muted, anchor: "middle" });
chip(90, 320, "charter.md", { w: 152 });
chip(270, 320, "ledger.md", { w: 152 });
arrow(
  [
    [256, 262],
    [256, 420],
  ],
  { tone: "dim", dashed: true, head: false },
);
box(76, 430, 170, 86, { title: "Worker", sub: "launch check", tone: "dim", titleSize: 18 });
box(266, 430, 170, 86, { title: "Worker", sub: "watch deploy", tone: "dim", titleSize: 18 });
arrow(
  [
    [256, 420],
    [161, 420],
    [161, 428],
  ],
  { tone: "dim", dashed: true },
);
arrow(
  [
    [256, 420],
    [351, 420],
    [351, 428],
  ],
  { tone: "dim", dashed: true },
);
text(256, 560, "subagents: one job, then gone", { size: 13, fill: C.muted, anchor: "middle" });

// One repo per Track.
const tracks = [
  {
    repo: "repo · auth-sdk",
    track: "token-refresh",
    branch: "feat/token-refresh",
    msg: "ready #18 @ a1b2c3d",
    worker: "test run",
  },
  {
    repo: "repo · web-app",
    track: "session-banner",
    branch: "feat/session-banner",
    msg: "ready #42 @ 9f8e7d6",
    worker: "e2e check",
  },
  {
    repo: "repo · billing-worker",
    track: "webhook-retries",
    branch: "feat/webhook-retries",
    msg: "started",
    worker: "lint",
  },
];
tracks.forEach((entry, index) => {
  const y = 120 + index * 170;
  frame(640, y, 512, 140, entry.repo);
  box(664, y + 22, 300, 96, {
    title: `Track · ${entry.track}`,
    sub: `worktree · ${entry.branch}`,
    titleSize: 17,
    subSize: 13,
  });
  box(986, y + 34, 142, 72, {
    title: "Worker",
    sub: entry.worker,
    tone: "dim",
    titleSize: 16,
    subSize: 13,
  });
  arrow(
    [
      [964, y + 70],
      [984, y + 70],
    ],
    { tone: "dim", dashed: true },
  );
  // Launch brief out, state change back.
  const lineY = y + 70;
  arrow(
    [
      [504, lineY],
      [660, lineY],
    ],
    { tone: "strong", tail: true },
  );
  text(580, lineY - 12, entry.msg, { size: 12, fill: C.text, anchor: "middle", knockout: true });
});
arrow(
  [
    [436, 206],
    [500, 206],
  ],
  { tone: "strong", head: false },
);
arrow(
  [
    [500, 206],
    [500, 530],
  ],
  { tone: "strong", head: false },
);

legend(48, 644, [
  { swatch: (x, y) => square(x + 8, y, 14, C.accent), label: "Orchestrator" },
  {
    swatch: (x, y) => square(x + 8, y, 14, C.lineStrong),
    label: "Track · own thread and worktree",
  },
  { swatch: (x, y) => square(x + 8, y, 14, C.dim), label: "Worker · subagent" },
  {
    swatch: (x, y) =>
      arrow(
        [
          [x, y],
          [x + 20, y],
        ],
        { tone: "strong", tail: true },
      ),
    label: "brief out · state back",
  },
]);
