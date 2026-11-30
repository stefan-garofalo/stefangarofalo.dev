---
title: "Orchestrating Agent Threads — Shape"
type: writer-artifact
artifact: shape
target: "articles/Orchestrating Agent Threads/article-v2.md"
source:
  - "fragments.md"
  - "beats.md"
updated: 2026-11-30
---

# Orchestrating Agent Threads — Shape

## Page promise

Show why cross-dependent multi-repository work outgrows a single Home Repo session, teach the transferable protocol for orchestrating parallel agent threads (primitives, disk state, AFK event loop, inbound liveness, generic Human Gates, exact-commit merge, rollout, and live verification), and define the minimum host contract (`spawn` + `send`) and Solo Thread boundary so engineers can apply the pattern on any capable harness.

## Voice and humanizer contract

Blend the plain, pattern-first structure of `aihero.dev/the-home-repo-pattern` with the direct, engineer-to-engineer reasoning and concrete `Suppose...` walkthroughs of `tkdodo.eu`, audited strictly against `blader/humanizer` v4.0.0 and `$technical-writing`:

- State points directly. Never use `not X, but Y`, `X rather than Y`, `This does not mean X. It means Y.`, or clipped negative tails unless correcting a real reader belief.
- Use plain verbs (`is`, `are`, `has`, `runs`, `waits`, `breaks`). Cut `serves as`, `operates as`, `functions as`, `boasts`, `features`, `offers`.
- Zero em dashes (`—`) or en dashes (`–`). Use periods, commas, colons, or parentheses.
- Zero decorative bolding. Define domain terms once in plain prose, then use consistent capitalized names (`Home Repo`, `Orchestrator`, `Track`, `Worker`, `Solo Thread`, `Charter`, `Track Ledger`, `Human Gate`, `Needs-you`, `Autonomous Decision`, `Capabilities`) without bold spam or `**Label:**` bullet lists.
- Plain sentence-case headings that name what the section holds. Never repeat the heading in the first sentence. No horizontal rules between sections.
- No staged openers (`Let's dive in`, `Here's the thing`, `The hard part is`), no one-line recap closers (`That is the real win`), no inflated significance (`pivotal`, `crucial`, `robust`, `landscape`, `underscore`, `highlight`, `showcase`), no shallow `-ing` tails (`ensuring`, `preventing`, `leaving...`), and no forced triads.
- Pure transferable pattern theory. Zero diary narration, zero calendar duration ("7 days"), zero private workflow nuance (no requirements grilling, no internal skill names, no hardcoded personal gate list).
- Short, varied paragraphs (2 to 4 sentences). One reader-facing job per section.

## Structure (9 sections, mapping all 13 beats)

### 0. Opening (no H2 — Beat 1)
- **Job:** Define the Orchestrator in plain English on top of the [Home Repo pattern](https://www.aihero.dev/the-home-repo-pattern) and state the protocol thesis.
- **Format:** 1 short paragraph (3 sentences).

### 1. `## The problem it solves` (Beat 2)
- **Job:** Explain why a single Home Repo session hits a wall on large cross-dependent changes, and name the coordination problems parallel threads create.
- **Format:** 1 short prose paragraph + 4-item plain numbered list (dependency ordering, state across compactions, detecting stalled threads, protecting human attention).

### 2. `## Four primitives` (Beat 3)
- **Job:** Separate responsibilities cleanly across Orchestrator, Track, Worker, and Solo Thread.
- **Format:** Compact 4-row table (`Primitive | Lifetime | Owns`) + 1 short prose paragraph explaining why Tracks are durable threads (isolated branch, worktree, and history, plus direct human inspection and steering) and why Workers stay ephemeral.

### 3. `## When to orchestrate` (Beat 4)
- **Job:** Remove the manual "single thread vs orchestrated" guess via one Home Repo entry thread, define the `Scopes x Size` rule, and show how a Solo Thread promotes via Track fork.
- **Format:** 1 intro paragraph + compact 3-row activation matrix (`Scopes | Size | Mode`) + 1 prose paragraph explaining why pull request count and LLM self-estimates of context fit fail, followed by Solo-to-Orchestrator promotion.

### 4. `## Disk state and the Listen loop` (Beat 5)
- **Job:** Show how a long-lived Orchestrator survives context compaction via two disk files (`Charter` and write-before-act `Track Ledger`) and how the pattern lifts [Durable Workflow Graphs](/blog/reliable-agent-workflows-need-state-machines) one level up into a one-time setup + steady `Listen` loop.
- **Format:**
  - Prose introducing Charter and Track Ledger through their invariants (write before acting for idempotence; send-time ordering so delayed messages never overwrite newer state).
  - Prose connecting to Durable Workflow Graphs without re-explaining them.
  - **Diagram 1:** Setup (`Intake -> Charter -> Split -> Spawn`) entering the `Listen` loop, reading/writing `Charter` and `Track Ledger` on disk, and dispatching `Tracks` and `Workers`.
  - **Artifact snippet 1:** Minimal 8-line generic `Track Ledger` block (`auth-sdk` + `web-app`) introduced by what the visible fields alone cannot show (written before the action it authorizes, readable without transcript history).

### 5. `## Staying non-blocking` (Beats 6 and 7)
- **Job:** Explain the generic AFK event-loop contract (idle steady state; any open wait stalls parallel Tracks) and how Tracks feed events into that loop cleanly.
- **Format:**
  - `### The AFK event loop`: Prose establishing the generic blocking failure (any open wait inside a turn, whether an interactive question dialog, a polling loop, or a slow check, blocks incoming Track updates), solved by Workers for waits, reversible Autonomous Decisions, and a non-blocking `Needs-you` queue.
  - `### How Tracks report in`: Prose covering the structured Track brief, state-change-only messages (`started`, `ready <PR> @ <commit>`, `blocked`, `out-of-bounds decision`, `done`), no acknowledgements, no recurring timers, and the post-spawn Worker liveness check for silent launch or worktree failures.

### 6. `## Gates and human reports` (Beats 8 and 9)
- **Job:** Define the Charter-pinned generic Human Gate boundary, authentic approval verification, and how Ledger state turns into scannable asynchronous human reports.
- **Format:**
  - Prose on the generic Human Gate boundary (high-impact, irreversible, or externally visible actions sit behind gates, with ambiguous cases defaulting to gated; everything else runs autonomously with a logged reversal path) and approval authenticity (direct human words or verified quote in a source thread, preventing paraphrased agent relays).
  - Prose on the 3-section Ledger-derived report (`Needs you`, `Changed since last report`, `Running`), plain scope names, and private secret-request channels outside the transcript.
  - **Artifact snippet 2:** Minimal 9-line plain-text report example showing one quotable `N1` item, one changed item, and one running item.

### 7. `## Merge, rollout, and live verification` (Beats 10 and 11 + hypothetical `Suppose...` trace)
- **Job:** Trace the post-code handoff from Track branch ownership through exact-commit merge, Orchestrator-owned guarded rollout, and Worker live behavioral verification, then prove the whole loop with one short concrete scenario.
- **Format:**
  - Prose on branch ownership (each Track owns and rebases its branch; optional integration branch only when combined diffs outgrow a reviewable PR) and exact-commit merge authority (`ready @ head commit`, verified checks, unmoved head).
  - Prose on post-merge rollout management (Orchestrator owns rollout per Charter targets, per-target guards serialize deploys to one target while independent targets run in parallel, Charter gates hold protected targets, Workers watch rollout to live version, deploy failures route back to the owning Track as defects) and surface-matched live verification (browser check for UI, behavior check for APIs, model checking for stateful concurrency).
  - **Diagram 2:** Track `ready @ commit` -> Exact-commit merge -> Per-target guarded rollout (Worker wait; failure loops back to Track) -> Worker live verification.
  - **Scenario (`Suppose...`):** One tight paragraph with generic `auth-sdk` and `web-app` repositories demonstrating how a gated `Needs-you` item on `web-app` holds only `web-app` while `auth-sdk` merges autonomously at its reported commit, deploys to staging through a Worker, and passes live verification.

### 8. `## Host requirements and tradeoffs` (Beats 12 and 13 + compact FAQ)
- **Job:** Establish the minimum host `Capabilities` contract (`spawn` + `send`), ground it in verified 2026 harnesses, state real tradeoffs and runtime limits honestly, and settle the three sharpest reader objections.
- **Format:**
  - Prose on host-agnostic Capabilities, single adapter isolation, the two required primitives (`spawn` + `send`), optional capability fallbacks, and automatic `Solo Thread` fallback when core capabilities are absent.
  - **Table 3 (Harness support):** 5-row table (`Harness | Cross-thread mechanism | Scope`) covering `T3 Code`, `Codex app`, `Claude Code`, `Cursor Projects`, and `Plugins / local brokers` (`opencode-mesh`, `opencode-courier`, `Agent Intercom`).
  - **Short FAQ (3 direct Q&As, `aihero.dev` style):**
    1. *Why not one big thread with subagents?*
    2. *What does orchestration cost?* (token budget, setup discipline, host limits: rate limits, delivery lag, provisioning failures)
    3. *When should a task stay solo?*
  - **Closing lines (2 sentences, no inflated bow):** State the bounded implication plainly and stop.

## Format decisions

- **Tables (3 total):** Used strictly where 3+ parallel rows share identical fields (`Primitives`, `Scopes x Size` activation matrix, `Harnesses`). Everything causal stays in prose.
- **Code/text blocks (2 total):** Minimal `Track Ledger` skeleton + minimal 3-section human report. Both carry structural layout that prose alone cannot show clearly.
- **Diagrams (2 planned for `article-v2.md`):**
  1. Setup -> `Listen` event loop with disk state (`Charter`, `Track Ledger`), `Tracks`, and `Workers`.
  2. Post-code lifecycle: `ready @ commit` -> exact-commit merge -> per-target guarded rollout (with failure loop back to Track) -> Worker live verification.
  (Match the blog's existing dark, near-monotone visual direction when rendered as assets.)
- **Explicit cuts (stay out of the article):** Personal 7-day run narration, internal repo/product names, requirements-grilling flow details, specific 4-item personal gate policy, Vercel wiki OOM side quest, raw tool-friction list, all-caps chat quotes.
- **Attribution check before publishing:** Verify whether to link `aihero.dev/the-home-repo-pattern` without an author name or credit Matt Pocock explicitly.
