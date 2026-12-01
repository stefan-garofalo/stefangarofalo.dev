// The orchestration the hero acts out, kept free of the DOM: one Orchestrator,
// a Track per repo, messages as packets along the links between them, and a
// ledger the Orchestrator writes one event per short turn. The view only
// draws this state and forwards clicks.

export type TrackState =
  | "launching"
  | "stalled"
  | "working"
  | "ready"
  | "gated"
  | "rolling"
  | "verified"
  | "gone";

export interface Track {
  cell: number;
  gated: boolean;
  glow: number;
  id: number;
  name: string;
  need: number;
  path: number[];
  pr: number;
  ripple: number;
  sha: string;
  state: TrackState;
  until: number;
  user: boolean;
  willStall: boolean;
}

export type PacketKind = "brief" | "report" | "worker";

export interface Packet {
  kind: PacketKind;
  onArrive: () => void;
  outbound: boolean;
  progress: number;
  track: Track;
}

export interface TrackTemplate {
  gated?: boolean;
  name: string;
  stall?: boolean;
  x: number;
  y: number;
}

export interface MeshLayout {
  orchestrator: { x: number; y: number };
  tracks: TrackTemplate[];
}

// Fractions of the scene, kept clear of the title in the lower left.
export const DESKTOP_LAYOUT: MeshLayout = {
  orchestrator: { x: 0.6, y: 0.34 },
  tracks: [
    { name: "auth-sdk", x: 0.28, y: 0.2 },
    { gated: true, name: "web-app", x: 0.9, y: 0.36 },
    { name: "billing-worker", stall: true, x: 0.8, y: 0.62 },
    { name: "search-api", x: 0.4, y: 0.52 },
  ],
};

export const MOBILE_LAYOUT: MeshLayout = {
  orchestrator: { x: 0.5, y: 0.3 },
  tracks: [
    { name: "auth-sdk", x: 0.2, y: 0.22 },
    { gated: true, name: "web-app", x: 0.82, y: 0.42 },
    { name: "billing-worker", stall: true, x: 0.3, y: 0.5 },
  ],
};

const SPAWN_NAMES = ["mobile-app", "infra", "docs-site", "payments", "notifier", "cli"];
const MAX_USER_TRACKS = 4;
const TURN = 0.4;
// Cells per second along a link.
const SPEED = { brief: 120, report: 110, worker: 60 } satisfies Record<PacketKind, number>;
const CLICK_RADIUS = 10;
const SPACING = 16;

// A seeded sine hash per call, so a static frame is stable for one slug.
const createRandom = (seed: number) => {
  let count = 0;
  return () => {
    count += 1;
    const value = Math.sin(count * 12.9898 + seed * 7853.123) * 43_758.5453;
    return value - Math.floor(value);
  };
};

export interface MeshEvents {
  ledger: (line: string) => void;
  track: (track: Track) => void;
}

export interface Mesh {
  approveAt: (cell: number) => boolean;
  needs: () => number[];
  orchestratorCell: number;
  packets: Packet[];
  spawnAt: (cell: number) => boolean;
  step: (delta: number) => void;
  tracks: Track[];
  wake: () => number;
}

export const createMesh = (
  columns: number,
  rows: number,
  layout: MeshLayout,
  seed: number,
  events: MeshEvents,
): Mesh => {
  const random = createRandom(seed);
  const cellAt = (x: number, y: number) =>
    Math.min(rows - 1, Math.max(0, Math.round(y))) * columns +
    Math.min(columns - 1, Math.max(0, Math.round(x)));
  const ox = Math.round(layout.orchestrator.x * columns);
  const oy = Math.round(layout.orchestrator.y * rows);
  const orchestratorCell = cellAt(ox, oy);
  const tracks: Track[] = [];
  const packets: Packet[] = [];
  const inbox: (() => void)[] = [];
  const timers: { at: number; run: () => void }[] = [];
  const needs: number[] = [];
  let clock = 0;
  let nextTurn = 0;
  let wake = 0;
  let nextId = 0;
  let nextPr = 17;
  let nextNeed = 1;
  let spawnIndex = 0;

  const after = (seconds: number, run: () => void) => {
    timers.push({ at: clock + seconds, run });
  };

  const sha = () =>
    Array.from({ length: 7 }, () => Math.floor(random() * 16).toString(16)).join("");

  // An elbow from the Orchestrator: across first, then up or down.
  const elbow = (tx: number, ty: number) => {
    const path: number[] = [];
    const sx = Math.sign(tx - ox);
    for (let x = ox; x !== tx; x += sx) {
      path.push(cellAt(x, oy));
    }
    const sy = Math.sign(ty - oy) || 1;
    for (let y = oy; y !== ty + sy; y += sy) {
      path.push(cellAt(tx, y));
    }
    return path;
  };

  const setState = (track: Track, state: TrackState) => {
    track.state = state;
    events.track(track);
  };

  const send = (track: Track, kind: PacketKind, outbound: boolean, onArrive: () => void) => {
    track.glow = 1;
    packets.push({ kind, onArrive, outbound, progress: 0, track });
  };

  // A Track's message wakes the Orchestrator, which handles one per turn.
  const report = (track: Track, handle: () => void) => {
    send(track, "report", false, () => inbox.push(handle));
  };

  const startWork = (track: Track) => {
    setState(track, "working");
    track.until = clock + 4 + random() * 6;
  };

  const verify = (track: Track) => {
    // A Worker watches the rollout, then runs end-to-end tests against it.
    send(track, "worker", true, () => {
      track.ripple = clock;
      after(2.4, () => {
        send(track, "worker", false, () =>
          inbox.push(() => {
            events.ledger(`${track.name} verified on staging`);
            setState(track, "verified");
            after(5, () => {
              if (track.state !== "verified") {
                return;
              }
              if (track.user) {
                setState(track, "gone");
              } else {
                startWork(track);
              }
            });
          }),
        );
      });
    });
  };

  const merge = (track: Track) => {
    events.ledger(`${track.name} merged ${track.sha}`);
    setState(track, "rolling");
    verify(track);
  };

  const launch = (track: Track) => {
    setState(track, "launching");
    send(track, "brief", true, () => {
      if (!track.willStall) {
        after(0.5, () =>
          report(track, () => {
            events.ledger(`${track.name} started`);
            startWork(track);
          }),
        );
      }
    });
    // The launch check: a Worker looks for the first message a little later.
    after(2.2, () => {
      if (track.state !== "launching") {
        return;
      }
      send(track, "worker", true, () =>
        send(track, "worker", false, () =>
          inbox.push(() => {
            if (track.state !== "launching") {
              return;
            }
            events.ledger(`${track.name} stalled, relaunching`);
            setState(track, "stalled");
            track.willStall = false;
            after(1.6, () => {
              if (track.state === "stalled") {
                launch(track);
              }
            });
          }),
        ),
      );
    });
  };

  const addTrack = (template: TrackTemplate, user: boolean) => {
    const x = Math.round(template.x * columns);
    const y = Math.round(template.y * rows);
    const track: Track = {
      cell: cellAt(x, y),
      gated: Boolean(template.gated),
      glow: 0,
      id: nextId,
      name: template.name,
      need: 0,
      path: elbow(x, y),
      pr: 0,
      ripple: -10,
      sha: "",
      state: "launching",
      until: 0,
      user,
      willStall: Boolean(template.stall),
    };
    nextId += 1;
    tracks.push(track);
    events.track(track);
    return track;
  };

  const ready = (track: Track) => {
    track.pr = nextPr;
    nextPr += 1;
    track.sha = sha();
    setState(track, "ready");
    report(track, () => {
      events.ledger(`${track.name} ready #${track.pr} @ ${track.sha}`);
      if (track.gated) {
        track.need = nextNeed;
        nextNeed += 1;
        needs.push(track.need);
        setState(track, "gated");
        events.ledger(`${track.name} gated (N${track.need})`);
      } else {
        after(TURN, () => merge(track));
      }
    });
  };

  for (const [index, template] of layout.tracks.entries()) {
    const track = addTrack(template, false);
    after(0.3 + index * 0.7, () => launch(track));
  }

  const near = (cell: number, other: number, radius: number) =>
    Math.hypot(
      (cell % columns) - (other % columns),
      Math.floor(cell / columns) - Math.floor(other / columns),
    ) <= radius;

  const approveAt = (cell: number) => {
    const track = tracks.find(
      (entry) => entry.state === "gated" && near(cell, entry.cell, CLICK_RADIUS),
    );
    if (!track) {
      return false;
    }
    needs.splice(needs.indexOf(track.need), 1);
    inbox.push(() => {
      events.ledger(`go N${track.need}, from you`);
      after(TURN, () => merge(track));
    });
    return true;
  };

  const spawnAt = (cell: number) => {
    const live = tracks.filter((track) => track.state !== "gone");
    if (
      near(cell, orchestratorCell, SPACING) ||
      live.some((track) => near(cell, track.cell, SPACING))
    ) {
      return false;
    }
    const users = live.filter((track) => track.user);
    if (users.length >= MAX_USER_TRACKS) {
      const [oldest] = users;
      const index = needs.indexOf(oldest.need);
      if (index !== -1) {
        needs.splice(index, 1);
      }
      setState(oldest, "gone");
    }
    const name = SPAWN_NAMES[spawnIndex % SPAWN_NAMES.length];
    spawnIndex += 1;
    const track = addTrack(
      {
        gated: random() < 0.4,
        name,
        stall: random() < 0.25,
        x: (cell % columns) / columns,
        y: Math.floor(cell / columns) / rows,
      },
      true,
    );
    inbox.push(() => {
      events.ledger(`${name} launched`);
      launch(track);
    });
    return true;
  };

  const step = (delta: number) => {
    clock += delta;
    wake = Math.max(0, wake - delta * 1.6);
    for (let index = timers.length - 1; index >= 0; index -= 1) {
      if (timers[index].at <= clock) {
        const [timer] = timers.splice(index, 1);
        timer.run();
      }
    }
    for (let index = packets.length - 1; index >= 0; index -= 1) {
      const packet = packets[index];
      if (packet.track.state === "gone") {
        packets.splice(index, 1);
      } else {
        packet.progress += SPEED[packet.kind] * delta;
        if (packet.progress >= packet.track.path.length - 1) {
          packets.splice(index, 1);
          packet.onArrive();
        }
      }
    }
    if (inbox.length > 0 && clock >= nextTurn) {
      const handle = inbox.shift();
      wake = 1;
      nextTurn = clock + TURN;
      handle?.();
    }
    for (const track of tracks) {
      track.glow = Math.max(0, track.glow - delta * 0.7);
      if (track.state === "working" && clock >= track.until) {
        ready(track);
      }
    }
    for (let index = tracks.length - 1; index >= 0; index -= 1) {
      if (tracks[index].state === "gone") {
        tracks.splice(index, 1);
      }
    }
  };

  return {
    approveAt,
    needs: () => needs,
    orchestratorCell,
    packets,
    spawnAt,
    step,
    tracks,
    wake: () => wake,
  };
};
