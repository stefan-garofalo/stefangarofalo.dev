---
slug: orchestrating-agent-threads
title: Orchestrating agent threads
publishedAt: 2026-11-30
summary: Once your agent harness supports cross-thread messaging, orchestrating parallel coding threads across repositories reduces to two Markdown files, an AFK event loop, and a short list of human gates.
author: Stefan Garofalo
---

The [Home Repo pattern](https://www.aihero.dev/the-home-repo-pattern) is great when you work across several repositories. One starting directory holds your skills, shared docs, and pointers to sibling repos, so a single agent session can clone what it needs and open worktrees per feature.

That setup scales surprisingly far, until a feature touches three or four repositories that depend on each other. You can keep everything inside one session, where the context window fills up and unrelated branches get tangled together, or you can open parallel threads across repos. Once you open parallel threads, you have a new problem: coordinating them without turning yourself into a human message router.

You do not need a custom orchestration framework or a background daemon to solve this. The unlock is one host capability: cross-thread messaging. Once your harness can spawn a thread in another repository and send a message between threads, the rest of the Orchestrator is two Markdown files on disk and a small set of rules.

## The problem it solves

Parallel threads remove the single-session bottleneck, and they hand you a different set of failure modes. Threads finish out of order, long-running coordinators lose merge and deploy rules after a context compaction, a newly launched thread can fail silently before sending a single line, and any blocking wait freezes every other thread behind it.

To run dependent threads in parallel without babysitting them, you need a lightweight protocol built around disk state, delegated waits, and a short written list of human gates.

## Four primitives

The pattern splits the work across four roles:

| Primitive | Lifetime | Owns |
| --- | --- | --- |
| Orchestrator | Long lived | Routing events, dependencies, merges, rollouts, and human reports |
| Track | Durable per scope | One scoped change inside its target repository's project |
| Worker | Short lived | One read-only check, verification pass, or async wait |
| Solo Thread | One task | Direct execution when multi-thread coordination is unnecessary |

Tracks are durable threads for two reasons. Each workstream needs its own isolated history, git worktree, and branch lifecycle inside its repository. A human also needs to be able to open any Track directly and steer it whenever a scope needs hands-on input. Workers stay ephemeral and out of your inbox so the Orchestrator stays free to handle incoming events.

## Cross-thread messaging is the unlock

The orchestration layer stays host-agnostic by naming abstract Capabilities and isolating concrete tool bindings in one adapter file. You only need two core capabilities from your harness to make the pattern work:

1. Spawn a new thread inside another repository's project with an initial brief.
2. Send a text message from one thread to another, waking the recipient if it is idle.

Optional capabilities like forking a thread, delegating an async Worker, watching a pull request, or opening a private secret prompt speed up liveness and cut latency. When a host lacks an optional capability, the Orchestrator falls back to reading pull request state on the next event or listing a missing secret as a pending human item.

Several coding harnesses already expose cross-thread primitives:

| Harness | Cross-thread mechanism | Scope |
| --- | --- | --- |
| T3 Code | Orchestrator MCP (`t3_thread_launch`, `t3_thread_send`) | Cross-project threads and delegated subagents |
| Codex app | `codex_app` MCP (`list_threads`, `read_thread`, `send_message_to_thread`, fork) | Persistent app and local threads |
| Claude Code | `ListAgents` and `SendMessage`, plus Agent Teams | Cross-session messaging and multi-session teams |
| Cursor Projects | Coordinator with inspectable parallel agents; side-chat relay | Project-scoped and multiplayer coordinators |
| Plugins and local brokers | `opencode-mesh`, `opencode-courier`, Agent Intercom | Adds peer messaging to runtimes without built-in thread tools |

If your harness cannot spawn threads or send messages between them, orchestration cannot run, so the entry thread drops straight into a Solo Thread.

## When to orchestrate

You should never have to guess up front whether a task deserves an Orchestrator or a regular session. Every task starts in one entry thread in your Home Repo. At intake, that thread looks at two dimensions: cross-dependency and size.

| Scopes | Size | Mode |
| --- | --- | --- |
| Many, cross-dependent | Large | Orchestrator with parallel Tracks |
| Many | Small | Solo Thread |
| One | Large | Solo Thread |

Cross-dependency weighed by size avoids two heuristics that break in practice. Pull request count misses structural complexity, since four tiny one-line bumps are faster in a single session than one big multi-repo change. Asking a model whether a task will fit inside one context window is worse, because LLMs cannot reliably estimate their own context fit.

When a task starts simple and later grows into cross-dependent work across repositories, a Solo Thread does not trap you. It promotes into an Orchestrator by forking its conversation history into a new Track with a handoff brief, then continuing in the original thread as the coordinator.

## Two Markdown files on disk

A long-lived Orchestrator outlives any single context window. If its rules or track status live only in chat history or scattered memory notes, the first context compaction wipes out merge policies and replays stale updates.

All durable state lives in two plain Markdown files that the Orchestrator reads at the start of every turn:

- `charter.md` holds the run's rules: target repositories, merge style, required checks, deploy targets and guards, secret stores, and human gates. When you change a rule mid-run, you update the Charter in one place.
- `ledger.md` (the Track Ledger) holds every Track's current state, pending human items, recorded decisions, and event log.

Two small invariants make `ledger.md` dependable. First, the Orchestrator writes the Ledger before taking the action it authorizes. If a "ready" message arrives twice, the second turn reads the updated state and becomes a no-op, giving you idempotence from a plain file. Second, incoming messages are judged by send time, so a delayed ping can never overwrite newer state.

```markdown
## Tracks

| Track | Repo | Status | Branch | Ready Commit |
| --- | --- | --- | --- | --- |
| auth-token-refresh | auth-sdk | merged | feat/token-refresh | a1b2c3d |
| session-banner | web-app | gated (N1) | feat/session-banner | 9f8e7d6 |

## Needs you

- N1: Merge web-app PR #42 (new user-facing banner). Reply "go N1".
```

Because both files stay lean, you can drop the entire chat transcript, open a fresh context, read `charter.md` and `ledger.md`, and resume without losing a single Track.

If you have read [Reliable agent workflows need state machines](/blog/reliable-agent-workflows-need-state-machines), this is a Durable Workflow Graph lifted one level up. Setup runs once to write the Charter, split scopes, and spawn Tracks. After setup, the router lives in a steady `Listen` loop, recomputing the next step from disk state on every incoming event.

## Staying non-blocking

### The AFK event loop

An Orchestrator assumes you are away from the keyboard between asynchronous check-ins. Its healthiest state is idle.

Each turn handles one incoming event (a Track state change, a pull request update, a Worker result, or a message from you), updates `ledger.md`, and ends immediately. Any operation that holds a turn open while waiting on an external actor or slow process breaks that loop, because incoming updates from parallel Tracks pile up unread behind it. Interactive question dialogs, inline polling loops, and slow inline checks all cause the same stall.

To keep the loop moving, the Orchestrator delegates waits and checks to async Workers, settles routine choices immediately as reversible Autonomous Decisions, and places anything that requires you into a non-blocking `Needs-you` queue. Only the Track behind a pending item pauses, and unrelated Tracks keep shipping.

### How Tracks report in

Events enter the loop through a short contract included in every Track's launch brief. The brief names the Track's scope, upstream dependencies, base branch, and `charter.md` path, and tells the Track to message the Orchestrator only on state changes: `started`, `ready <PR> @ <commit>`, `blocked`, `out-of-bounds decision`, or `done`.

Acknowledgements are forbidden and the Orchestrator runs no recurring status timers, so idle chatter never wakes the coordinator.

Event-driven spawning has one failure mode: launching a thread or provisioning a worktree can fail silently before the child ever sends its `started` line. Right after spawning a Track, the Orchestrator dispatches a short-lived Worker to check whether the thread began running. If it does not start within a tight timeout, the Ledger marks the Track as stalled so the failure surfaces immediately.

## Gates and scannable reports

Without a written boundary in `charter.md`, a coordinator swings between two bad habits: pinging you for routine fixes it could handle on its own, or executing irreversible actions without permission.

A short Human Gate list in the Charter draws the line. High-impact, irreversible, or externally visible actions sit behind gates, and any ambiguous case defaults to gated. Everything outside that list runs autonomously and gets logged in `ledger.md` with a clear reversal path.

Approval also needs a strict authenticity rule. A gate opens only when the approval comes from your own words, typed directly in the Orchestrator thread or verified verbatim against your messages in a source thread. A paraphrased "the user said go" relayed by another agent never counts.

When you come back to check in, you should be able to scan the entire multi-repo run in ten seconds. Every report comes straight from `ledger.md` in three fixed sections:

```text
Needs you
- N1: Merge web-app PR #42 (new user-facing banner). Reply "go N1".

Changed since last report
- auth-sdk (auth-token-refresh): merged a1b2c3d, deployed to staging, API behavior check passed.

Running
- billing-worker (webhook-retries): implementing changes on feat/webhook-retries.
```

Plain repository and scope names replace cryptic internal IDs so you can unblock items by quoting a single line. Whenever a Track or deploy needs a secret, the Orchestrator uses the host's private secret request channel so credentials never enter the chat transcript.

## Merge, rollout, and live verification

Each Track owns its branch from first commit through merge. When upstream moves, the Track rebases its own branch and reports a fresh ready commit, so the Orchestrator never resolves code conflicts on a Track's behalf. A shared integration branch is optional; you only add one when combined cross-repo diffs grow too large for a single reviewable pull request.

A Track never merges its own pull request. It reports `ready <PR> @ <commit>`, and the Orchestrator merges only that exact commit, only after repository checks pass, and only if the branch head has not moved since the Track reported ready.

Once a pull request merges, rollout ownership shifts to the Orchestrator. Following the deploy targets, guards, and Human Gates in `charter.md`, the Orchestrator prevents overlapping deploys to the same target while letting independent targets run in parallel. A Worker watches the rollout until the target reports the new version live. If a deploy fails, the Orchestrator routes the failure back to the owning Track as a defect.

Green CI and a finished deploy only prove that the build packaged and uploaded. Once a target is live, a Worker verifies live behavior using the check that fits the change: an end-to-end browser check for UI, a behavioral check for an API, or model checking for stateful concurrency.

Suppose `auth-sdk` and `web-app` are running in parallel. `web-app` finishes a new user-facing banner and sends `ready #42 @ 9f8e7d6`. Because user-facing changes sit behind a Human Gate in the Charter, the Orchestrator writes `gated (N1)` to `ledger.md`, appends `N1` to the report, and ends its turn. Ten minutes later, `auth-sdk` reports `ready #18 @ a1b2c3d` for an internal token fix. The Orchestrator wakes up, confirms checks are green on `a1b2c3d` and the head has not moved, merges the pull request autonomously, starts the staging deploy, and hands the wait to a Worker. When staging goes live, another Worker verifies the token refresh endpoint and marks `auth-sdk` verified while `N1` waits for your reply.

## Tradeoffs and getting started

Multi-thread orchestration uses more tokens than a single session and requires upfront Charter discipline. Its guarantees are also bounded by your host runtime: API rate limits, message delivery lag, and worktree provisioning failures still happen, which is why the liveness Worker and Ledger fallbacks exist.

### Why not one thread with subagents?

Subagents work well for focused checks where you only want a final answer. They cannot replace Tracks because you cannot open a subagent thread directly to steer a complex scope, and a subagent does not persist past its parent's turn with its own durable branch lifecycle.

### When should a task stay solo?

Whenever a task fits one scope, or touches several repositories with small, low-risk changes. Coordination overhead only pays off when multiple cross-dependent scopes are large enough that running them serially in one thread becomes a bottleneck.

### How fast can you try this?

If you already use a Home Repo on a harness with cross-thread messaging, you are most of the way there. Pick a harness that can spawn and message threads, add a `charter.md` and `ledger.md` convention to your Home Repo, and start your next multi-repo feature from one entry thread. Let it stay a Solo Thread when the work is small, and let it spawn Tracks when cross-repo dependencies demand parallelism.
