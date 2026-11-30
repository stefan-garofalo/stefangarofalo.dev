---
slug: orchestrating-agent-threads
title: Orchestrating agent threads
publishedAt: 2026-11-30
summary: Once your agent harness supports cross-thread messaging, orchestrating parallel coding threads across repositories reduces to two Markdown files, an AFK event loop, and a short list of human gates.
author: Stefan Garofalo
---

The [Home Repo pattern](https://www.aihero.dev/the-home-repo-pattern) is great when you work across several repositories. One starting directory holds your skills, shared docs, and pointers to sibling repos, so a single agent session can clone what it needs and open worktrees per feature.

That setup scales surprisingly far, until a feature touches three or four repositories that depend on each other. You can keep everything inside one session, where the context window fills up and unrelated branches get tangled together, or you can open parallel threads across repos. Once you open parallel threads, you have a new problem: coordinating them without turning yourself into a human message router.

You don't need a custom orchestration framework or a background daemon to fix this. The only thing your harness has to support is cross-thread messaging. Once an agent can spawn a thread in another repo and send a message between threads, the rest of the pattern is two Markdown files on disk and a few rules.

## The problem it solves

Parallel threads fix the single-session bottleneck, and they fail in four predictable ways. Threads finish out of order, a long-running coordinator forgets merge and deploy rules after a context compaction, a newly launched thread can fail silently before sending a single line, and any blocking wait freezes every other thread queued behind it.

## Three primitives

The model splits work across three roles:

| Primitive | Lifetime | Owns |
| --- | --- | --- |
| Orchestrator | Long lived | Routing events, dependencies, merges, rollouts, and human reports |
| Track | Durable per scope | One scoped change inside its target repository's project |
| Worker | Short lived | A subagent inside a Track or Orchestrator thread for one read-only check, test run, or async wait |

Each Track needs its own history, git worktree, and branch lifecycle inside its repo, and you want to be able to open any Track yourself and steer it when a scope needs hands-on input. That's why Tracks are real, durable threads. Workers are just subagents inside a Track or Orchestrator thread. They stay short lived and out of your inbox, so the parent thread stays free for incoming events.

## All you need is cross-thread messaging

You don't need to tie your orchestration rules to a single tool. The pattern only requires two capabilities from your harness:

1. Spawn a thread in another repo's project with an initial brief.
2. Send a text message from one thread to another, waking the recipient if it's idle.

Everything else (forking a thread, delegating an async Worker, or watching a PR) is optional. Those extras catch stalls faster and save round trips; without them, the Orchestrator can still check PR state on the next event.

Several coding harnesses already ship cross-thread primitives:

| Harness | Cross-thread mechanism | Scope |
| --- | --- | --- |
| T3 Code | Orchestrator MCP (`t3_thread_launch`, `t3_thread_send`) | Cross-project threads and delegated subagents |
| Codex app | `codex_app` MCP (`list_threads`, `read_thread`, `send_message_to_thread`, fork) | Persistent app and local threads |
| Claude Code | `ListAgents` and `SendMessage`, plus Agent Teams | Cross-session messaging and multi-session teams |
| Cursor Projects | Coordinator with inspectable parallel agents; side-chat relay | Project-scoped and multiplayer coordinators |
| Plugins and local brokers | `opencode-mesh`, `opencode-courier`, Agent Intercom | Adds peer messaging to runtimes without built-in thread tools |

## When to orchestrate

You don't want orchestration overhead on every task. Start a task in a regular thread in your Home Repo, and decide whether to spin up an Orchestrator by checking two things: cross-dependency and size.

| Scopes | Size | Approach |
| --- | --- | --- |
| Many, cross-dependent | Large | Orchestrator with parallel Tracks |
| Many | Small | Single thread |
| One | Large | Single thread |

Cross-dependency weighed by size beats the two rules people usually try first. Counting pull requests doesn't work, because four tiny one-line bumps are faster in one thread than a single big cross-repo change. Asking a model whether a task will fit in one context window is worse, because models are bad at estimating their own context fit.

Starting in a single thread doesn't lock you in. If a task grows into cross-dependent work across repos, you can fork that thread's history into a new Track with a handoff brief and let the original thread take over as the Orchestrator.

## Two Markdown files on disk

A long-lived Orchestrator outlives any single context window. If its rules or track status live only in chat history or scattered memory notes, the first context compaction wipes out merge policies and replays stale updates.

Keep all state in two Markdown files that the Orchestrator reads at the start of every turn:

- `charter.md` holds the run's rules: target repositories, merge style, required checks, deploy targets, and human gates. When you change a rule mid-run, you update `charter.md` in one place.
- `ledger.md` holds every Track's current state, pending human items, recorded decisions, and event log.

Two rules keep `ledger.md` from drifting. First, write the updated state to `ledger.md` before taking the action it authorizes. If a "ready" message arrives twice, the second turn sees the updated state and does nothing, which gives you idempotence out of a Markdown file. Second, judge incoming messages by send time, so a delayed ping can't overwrite newer state.

```markdown
## Tracks

| Track | Repo | Status | Branch | Ready Commit |
| --- | --- | --- | --- | --- |
| auth-token-refresh | auth-sdk | merged | feat/token-refresh | a1b2c3d |
| session-banner | web-app | gated (N1) | feat/session-banner | 9f8e7d6 |

## Needs you

- N1: Merge web-app PR #42 (new user-facing banner). Reply "go N1".
```

You can throw away the entire chat transcript, open a fresh session, read `charter.md` and `ledger.md`, and pick up without losing a Track.

If you've read [Reliable agent workflows need state machines](/blog/reliable-agent-workflows-need-state-machines), you'll recognize the shape: this is a Durable Workflow Graph one level up. Setup runs once to write `charter.md`, split scopes, and spawn Tracks. After that, the Orchestrator runs as an event loop that recomputes the next step from disk state on every incoming message.

## Staying non-blocking

### The AFK event loop

Design the Orchestrator around the assumption that you're away from the keyboard between check-ins, so its best state is idle.

Each turn handles one incoming event (a Track state change, a pull request update, a Worker result, or a message from you), updates `ledger.md`, and ends immediately. Anything that holds a turn open while waiting breaks the loop, because updates from other Tracks pile up unread behind it. An interactive question dialog, a `sleep` loop polling CI, or a slow inline check all stall the coordinator in the same way.

To keep the loop moving, hand waits and checks to async Workers, let the Orchestrator make routine choices as reversible decisions, and put anything that needs your input into a non-blocking `Needs-you` queue. Only the Track behind a pending item pauses, and unrelated Tracks keep shipping.

### How Tracks report in

Give each Track its reporting rules in its launch brief: scope, upstream dependencies, base branch, `charter.md` path, and a rule to message the Orchestrator only on state changes (`started`, `ready <PR> @ <commit>`, `blocked`, `out-of-bounds decision`, or `done`).

Tracks never send acknowledgements, and the Orchestrator runs no polling timers, so idle chatter doesn't wake it up.

Silent startup failures are the one catch with event-driven spawning: launching a thread or provisioning a worktree can fail before the child ever sends its `started` line. Right after launching a Track, spawn a short-lived Worker to confirm it came up. If it hasn't reported in after a couple of minutes, mark the Track as stalled in `ledger.md`.

## Gates and scannable reports

Without a written boundary in `charter.md`, a coordinator swings between two bad habits: pinging you for routine fixes it could handle on its own, or running irreversible actions without permission.

Put a short human gate list in `charter.md`: high-impact, irreversible, or externally visible actions wait for approval, and ambiguous cases count as gated. Everything outside that list runs autonomously and gets logged in `ledger.md` with a way to reverse it.

Only open a gate on your own explicit approval. A paraphrased "the user said go" relayed by another agent doesn't count.

When you come back to check in, you should be able to scan the entire multi-repo run in ten seconds. Build every report straight from `ledger.md` in three fixed sections:

```text
Needs you
- N1: Merge web-app PR #42 (new user-facing banner). Reply "go N1".

Changed since last report
- auth-sdk (auth-token-refresh): merged a1b2c3d, deployed to staging, end-to-end tests passed.

Running
- billing-worker (webhook-retries): implementing changes on feat/webhook-retries.
```

Use plain repo and scope names so you can unblock an item by quoting a single line.

## Merge, rollout, and live verification

Each Track owns its branch from first commit through merge, so the Orchestrator never resolves code conflicts on a Track's behalf.

A Track never merges its own pull request. It reports `ready <PR> @ <commit>`, and the Orchestrator merges that exact commit once checks pass and the branch head hasn't moved.

Once a PR merges, the Orchestrator handles the rollout. It serializes deploys to the same target while letting unrelated targets deploy in parallel, delegates waiting on the rollout to a Worker, and sends any deploy failure back to the owning Track as a bug.

Green CI and a finished deploy only prove that the build packaged and uploaded. Once the new version is up, a Worker runs end-to-end tests against it.

Suppose `auth-sdk` and `web-app` are running in parallel. `web-app` finishes a new user-facing banner and sends `ready #42 @ 9f8e7d6`. Because user-facing changes sit behind a human gate in `charter.md`, the Orchestrator writes `gated (N1)` to `ledger.md`, adds `N1` to the report, and ends its turn. Ten minutes later, `auth-sdk` reports `ready #18 @ a1b2c3d` for an internal token fix. The Orchestrator wakes up, confirms checks are green on `a1b2c3d` and the head hasn't moved, merges the pull request autonomously, starts the staging deploy, and hands the wait to a Worker. When staging goes live, another Worker runs end-to-end tests against the new version and marks `auth-sdk` as verified while `N1` waits for your reply.

## Tradeoffs and getting started

Multi-thread orchestration uses more tokens than a single session, and you have to write down your `charter.md` rules before you kick off a run. It also can't outrun your host: API rate limits, delivery lag, and broken worktree setups still happen, which is why the startup liveness check and disk state matter.

### Why not one thread with subagents?

Subagents work well for focused checks where you only want a final answer. They can't replace Tracks because you can't open a subagent thread to steer a complex scope, and a subagent disappears when its parent's turn ends, so it can't hold a durable branch lifecycle.

### How fast can you try this?

If you already have a Home Repo and a harness with cross-thread messaging, you're most of the way there. Add a `charter.md` and `ledger.md` convention to your Home Repo and start your next multi-repo task from a single thread. Keep it in one thread when the work is small, and spin up Tracks when cross-repo dependencies get in each other's way.
