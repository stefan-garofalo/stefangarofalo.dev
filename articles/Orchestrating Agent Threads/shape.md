---
title: "Orchestrating Agent Threads - Shape"
type: writer-artifact
artifact: shape
target: "articles/Orchestrating Agent Threads/article-v2.md"
source:
  - "fragments.md"
  - "beats.md"
updated: 2026-11-30
---

# Orchestrating Agent Threads - Shape

## Page promise

Show why cross-dependent multi-repository work outgrows a single Home Repo session, prove that cross-thread messaging (`spawn` + `send`) plus two plain Markdown files on disk is all you need to run parallel agent threads reliably, and walk through the full transferable protocol so an engineer can set it up on any capable harness today.

## Voice and humanizer contract

Match the conversational engineer-to-engineer clarity of `tkdodo.eu` (`reliable-query-prefetching-with-tanstack-router`) paired with the direct, low-ceremony pattern teaching of `aihero.dev/the-home-repo-pattern`, audited strictly against `blader/humanizer` v4.0.0 and `$technical-writing`:

- Opening B voice: direct, approachable, natural contractions where they fit, zero academic stiffness, and make the reader feel this is easy to start without a custom framework.
- State points directly. Never use `not X, but Y`, `rather than`, `instead of`, or clipped negative tails as rhythm crutches.
- Use plain verbs (`is`, `are`, `has`, `runs`, `waits`, `breaks`). Cut `serves as`, `operates as`, `functions as`, `acts as`, `boasts`, `features`, `offers`.
- Zero em dashes (`—`) or en dashes (`–`). Use periods, commas, colons, or parentheses.
- Zero decorative bolding in prose or `**Label:**` bullet lists. Use capitalized domain terms (`Home Repo`, `Orchestrator`, `Track`, `Worker`, `Solo Thread`, `Charter`, `Track Ledger`, `Human Gate`, `Needs-you`, `Autonomous Decision`, `Capabilities`) in plain text and inline code for filenames and wire formats.
- Plain sentence-case headings. Never repeat the heading in sentence 1. No horizontal rules between sections. Straight quotes only.
- Cut staged run-ups, one-line recap closers, inflated significance words (`crucial`, `pivotal`, `robust`, `landscape`, `underscore`, `highlight`, `showcase`), shallow `-ing` tails, and forced triads.
- Pure transferable pattern theory: zero diary narration, zero calendar duration, zero private workflow nuance, zero hardcoded personal gate policy.

## Structure (9 sections, mapping all 13 beats)

### 0. Opening (no H2 - Beat 1, Opening B voice)
- Home Repo scales surprisingly far until a feature spans three or four dependent repos. Opening parallel threads solves single-session congestion and creates a coordination problem.
- Immediately lower the barrier: you do not need a custom framework or daemon. Cross-thread messaging is the real unlock; once your harness can spawn a thread in another repo and send a line between threads, the rest is two Markdown files on disk and a small set of rules.

### 1. `## The problem it solves` (Beat 2)
- Parallel threads remove the single-session bottleneck and bring four concrete failure modes: out-of-order completion, policy drift across context compactions, silent launch failures, and blocking waits that freeze every parallel thread behind them.

### 2. `## Four primitives` (Beat 3)
- 4-row table (`Primitive | Lifetime | Owns`) for Orchestrator, Track, Worker, Solo Thread.
- Short prose on why Tracks are durable threads (isolated branch, worktree, and history, plus direct human inspection and steering) and why Workers stay ephemeral.

### 3. `## Cross-thread messaging is the unlock` (Beat 12 elevated early)
- Why this pattern is easy to adopt: the protocol names abstract Capabilities and isolates host tool bindings in one adapter layer. Only two core capabilities are required: spawning a thread in another repository's project and sending a message between threads.
- Optional capabilities (forking, async Workers, pull request watches, private secret requests) speed up liveness and degrade cleanly to Ledger checks or Needs-you items when absent.
- 5-row verified harness table (`Harness | Cross-thread mechanism | Scope`) covering `T3 Code`, `Codex app`, `Claude Code`, `Cursor Projects`, and `Plugins and local brokers` (`opencode-mesh`, `opencode-courier`, `Agent Intercom`).
- On any host lacking `spawn` or `send`, the entry thread falls back to a Solo Thread.

### 4. `## When to orchestrate` (Beat 4)
- One entry thread in the Home Repo removes the up-front guess.
- 3-row activation matrix (`Scopes | Size | Mode`) based on cross-dependency weighed by size.
- Why pull request count and LLM self-estimates of context fit fail, plus Solo-to-Orchestrator promotion by forking history into a Track with a handoff brief.

### 5. `## Two Markdown files on disk` (Beat 5)
- Why a long-lived Orchestrator outlives its context window: `charter.md` (rules, targets, gates) and `ledger.md` (track state, pending human items, decisions), read at the start of every turn.
- Two invariants: write the Ledger before acting (idempotence on duplicate events) and judge messages by send time (delayed pings never overwrite newer state).
- Link to [Durable Workflow Graphs](/blog/reliable-agent-workflows-need-state-machines) one level up: setup runs once, then the router lives in a steady `Listen` loop.
- Minimal illustrative `ledger.md` snippet (generic `auth-sdk` + `web-app` rows) introduced by its write-before-act invariant.

### 6. `## Staying non-blocking` (Beats 6 and 7)
- `### The AFK event loop`: idle steady state; every turn handles one event, writes the Ledger, and ends; generic blocking failure (any open wait inside a turn, whether an interactive question dialog, a polling loop, or a slow check, stalls parallel Tracks); resolution via async Workers, reversible Autonomous Decisions, and non-blocking `Needs-you` items.
- `### How Tracks report in`: structured Track brief with state-change-only messages (`started`, `ready <PR> @ <commit>`, `blocked`, `out-of-bounds decision`, `done`), no acknowledgements, no recurring timers, and a post-spawn Worker liveness check for silent launch or worktree failures.

### 7. `## Gates and scannable reports` (Beats 8 and 9)
- Generic Charter Human Gate boundary (high-impact, irreversible, or externally visible actions sit behind gates, with ambiguous cases defaulting to gated; everything else runs autonomously with a logged reversal path) + approval authenticity (direct human words or verified quote in a source thread).
- Ledger-derived 3-section human report (`Needs you`, `Changed since last report`, `Running`), plain scope names, private secret channels outside chat.
- Minimal 9-line illustrative report snippet.

### 8. `## Merge, rollout, and live verification` (Beats 10 and 11 + `Suppose...` trace)
- Branch ownership (Tracks own and rebase their own branches; optional integration branch only for oversized diffs) and exact-commit merge authority (`ready <PR> @ <commit>`, checks green, head unmoved).
- Post-merge rollout ownership shifts to the Orchestrator: Charter targets, per-target guards (no overlapping deploys to one target while independent targets run in parallel), Charter gates, Worker deploy waits, deploy failures routed back to the owning Track as defects.
- Post-deploy live verification by a Worker matching the surface (browser check for UI, behavior check for APIs, model checking for stateful concurrency).
- Concrete 1-paragraph `Suppose...` trace (`auth-sdk` + `web-app`) proving non-blocking parallel progress through a gated `Needs-you` item, exact-commit merge, guarded rollout, and live verification.

### 9. `## Tradeoffs and getting started` (Beat 13 + crisp FAQ + minimal start)
- Honest cost and runtime boundary (token budget, setup discipline, host limits: delivery delays, rate limits, provisioning failures).
- 3 short FAQ Q&As (Why not one thread with subagents? When should a task stay solo? What do you actually need to start today?).
- Plain, low-ceremony closing showing how simple it is to start with a Home Repo, a cross-thread harness, and two Markdown files.
