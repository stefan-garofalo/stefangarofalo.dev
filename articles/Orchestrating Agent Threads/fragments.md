# Orchestrating Agent Threads

One thread ran six or seven other threads for seven days straight. A harness engine rewrite, a shared chat SDK rewrite, and the rollout of both to customer portals, all depending on each other, all moving at once. I don't think it would have been possible without it.

---

Prerequisite: the Home Repo pattern (aihero.dev, "The Home Repo Pattern", https://www.aihero.dev/the-home-repo-pattern). One repository holds the skills, the AGENTS.md and the shared docs; its AGENTS.md has one pointer line per sibling repo. "You run your agent in the Home Repo." The orchestrator is what you get when the agent you run there stops doing the work and starts running the threads that do it.

(Check attribution: the page itself names no author. I know it as Matt Pocock's pattern; the examples point at `mattpocock/skills`.)

---

Home Repo quotes worth stealing:

- "When a project spans several repos, an agent started in one of them sees only that repo."
- "Sessions begin in the Home Repo, which is also where cross-repo features get grilled."
- "Each repo is cloned once. Each feature gets a worktree inside that clone."
- "Code stays where it is, and each repo keeps its history, remote and issue tracker."

The Home Repo answers *where* the agent starts. It does not answer *how one agent runs five dependent pieces of work in parallel without becoming the bottleneck*. That's the gap.

---

The shape I fell into, before it had a name:

- I started requirements grills in separate threads, one per scope.
- When a grill closed, I typed `$delivery-phase` in that thread.
- One long thread sat above all of them and coordinated: merges, syncs, deploys, "who is waiting on whom".
- The threads messaged each other. "idk what thing t3 internally used. i just know that we had separate actual threads and they messaged eachother."

It worked. It also burned through my limits. Not really an issue after seven days of running nonstop.

---

The retro numbers, raw:

- ~1,433 runs over 18–26 Nov in the coordinator thread. 75 MB transcript. 1,448 user turns.
- 180 messages I typed myself, plus ~190 inline comments on quoted lines.
- 78 linked PRs.
- 5 context compactions, summaries up to ~27k characters.
- 843 messages sent to child threads, 755 back. About 208 of those were acks.
- 1,587 text messages from the coordinator, average 929 characters, 155 over 2,000.
- 1,347 Bash calls. 309 of them `sleep`. 51 until/while loops.
- ~40 memory notes written during the run. One of them 46 KB.

---

The worst failure was the most innocent tool: the question dialog.

21 `AskUserQuestion` calls, 30 questions, about **26 hours** of a blocked coordinator. The longest block: 591 minutes, overnight, with 8 child messages queued behind it. Another one: 356 minutes. "27 messages … stayed queued for hours."

While a question dialog is open, the thread can't take a turn. Every child report waits. When I finally answered in the morning, the coordinator replayed hours of stale state, including asking me to merge PRs that were already merged.

---

A blocking question in a coordinator is a synchronous call on the event loop. Same bug as `readFileSync` in a Node request handler: one slow wait, and everything behind it stalls.

---

The questions weren't useless. That's the twist.

I picked the recommended option on only 13 of 30. The other 17 got answers like "why are we doing this", "we are not blocking anything, spin up a fix", "rebase, later we squash".

So the fix isn't "stop asking". It's "stop blocking". The question becomes a line in a report. The work behind it waits. Everything else keeps moving.

---

What I eventually typed, on day seven, in caps:

"FROM NOW ON ITS FUCKING FORBIDDEN YOU USE THE ASK USER QUESTION TOOL FUCKING ALWAYS PROCEED AUTONOMOUSLY WITH YOUR RECOMM. QUESTIONS BLOCK THE THREADS FROM MESSAGING YOU BACK. YOU ARE FUCKING AFK STOP ASKING ME"

And it still only landed as a memory note. Rules learned by shouting don't survive the next compaction.

---

Second failure: the coordinator was too busy to coordinate.

309 sleeps. Deploy pipelines watched inside its own turn. 249 messages arrived while it was mid-turn. A thread that's polling can't listen.

What I told it: "use subagents to handle pings so you stay fresh and free."

Rule that came out of it: route, decide, delegate, end the turn. Waits go to Workers or background tasks. The orchestrator's best state is idle.

---

The Stop-hook goal made it worse. It pushed the coordinator back into work 80 times in about 12 hours. And the goal still required notification tests that I'd dropped that morning. The agent couldn't edit its own goal. A goal the agent can't amend is a goal that outlives your intent.

Fix: goals become exit criteria in a file the orchestrator owns and updates when I change scope.

---

Third failure: nothing noticed when a child stopped.

Top-level threads don't wake their parent. I had to ask "Why are you idle?" while both forks had been waiting on me for 25 minutes.

Worse: one launched thread never started. Its git credential was empty, worktree provisioning failed, its 4 queued messages never ran, and no error came back to the sender. Launched at 19:56. I found it at 22:26.

Fix: every brief tells the Track to report each state change. After every spawn, a Worker checks the thread actually started. Not started within 2 minutes → stalled. (I asked for 2 minutes. The proposal was 10.)

---

"the threads are (or should be) instructed to prompt you, so no need for dumb cron checks. you will be told"

No polling. No heartbeat cron. Events wake the orchestrator: a Track line, a PR update, a Worker result, me.

---

Fourth failure: gates in the wrong places.

It asked me for things it could do itself:
- "go look … we made many mock accounts"
- "no you do it with browser use"
- "you do it now"
- "no need for dumb cron checks"

It applied rules too widely:
- a deploy to one customer blocking a different app's staging ("that's a deploy to another thing")
- a staging dry run nobody needed ("why are we doing this")
- review guides for every PR, not only functional ones

And in the other direction: a child thread merged and released a package on an approval that came through a tool call, not from me.

Over-asking and under-asking are the same bug: the gate list lives nowhere.

---

The Human Gate list I ended with is short:

- production deploys
- merging a new functional PR
- infrastructure that costs money
- deleting production data (unless an approved, merged migration does it)

Everything else is autonomous. Fix merges, package publishes ("obviously"), dev and staging deploys, messages to colleagues, new secrets it generates itself.

Functional vs fix is judged by what the PR does: new behavior a user or an API caller can see is functional. Unclear counts as functional.

---

Approval authenticity: a "go" counts when I type it in the orchestrator thread, or when it's relayed with my quoted words and the orchestrator finds those words in my own messages in the source thread. A paraphrased go from another agent is not a go.

---

Fifth failure: the rules lived in memory notes and kept changing.

Deploy rules flipped three times. Merge style flip-flopped between squash and merge commits. Squash syncs left `main` out of the integration branch's history, so the release PR ended up 85 commits behind and conflicted.

Fix: a **Charter**, written once at the start of the run, in one file. Repositories, merge style, review gate per repo, deploy targets and guards, secret stores, Human Gates, model settings. The orchestrator writes it on its own and shows it in its first report. It doesn't wait for approval. When I change a rule, the Charter changes in place.

---

Sixth failure: state lived in the context window.

Five compactions. After each one it acted on stale pings. "judge pings by send time" — not arrival order.

Fix: a **Track Ledger** on disk. The orchestrator reads it at the start of every turn. Every report is built from it. The transcript is never required to resume.

"no its fine one long lived. we are persisting state in fs anyway"

Once state is on disk, you don't need to rotate the orchestrator. Compaction stops being scary.

---

Ledger detail I like: write the Ledger *before* the action it records. Then a repeated event finds the new state and changes nothing. "Grill closed" arrives twice → the second one sees `delivering` and is ignored. Idempotence for free, out of a Markdown file.

---

Seventh failure: reports I couldn't read.

929 characters on average, full of internal codes: T60, C1, Q31, PR-C, "sync #3". I replied `$wait-what?` four times to one message. "what threads exactly?" "what does this mean?" "just give me the original PR-C".

What worked: I answered by quoting a line, about 50 times.

So the report has three parts, always:

1. **Needs you** — one quotable line per item, led by a stable id: `N3 — Merge the chat release PR (new functionality): reply "go N3".`
2. **Changed since last report**
3. **Running**

Names, not codes.

---

Ping noise: about 208 acks. Each one woke the coordinator for nothing. Rule: Tracks send state changes only. Started, grill closed, ready, blocked, out-of-bounds decision, done. No acks.

---

Secrets got pasted into chat. There was a private secret card the whole time. Now: secrets only through the host's secret request, stored in the project's own store (a Vaultwarden CLI vault, a secrets CLI, the deploy platform's envs, whatever the Charter names).

---

The inversion.

I used to decide myself: is this a single-thread job or an orchestrated one? Then start grills here and there and later attach the orchestrator.

Flip it: always start in the orchestrator. It decides. If the work doesn't need orchestration, it **goes solo** and just becomes a normal thread running the phase itself.

"I want to offload away the user responsibility to either pick the orchestrator phase or a regular single thread implementation."

---

The go-solo rule took three tries.

Try 1 (mine): one repo, at most one PR, no dependencies, no integration branch. Rejected: "not only cardinality, it depends on the size of prs and repo."

Try 2 (mine): orchestrate when it won't fit in one thread's context. Rejected: "this invariant is flaky we wont use. llms cant estimate this."

Try 3 (Stefan's): "big size for many cross dependent scope is orch. many scopes small size can be solo. big size one scope can be solo."

| Scopes | Size | Result |
| --- | --- | --- |
| Many, cross-dependent | Big | Orchestrate |
| Many | Small | Solo |
| One | Big | Solo |

The invariant is cross-dependency, weighed by size. Not PR count. Not context fit.

---

"Will it fit in one thread's context" sounds like the obvious test. It's the one test an LLM can't run on itself.

---

A Solo Thread can grow back. If the work turns into parallel scopes across repos, it reopens the orchestrator phase: forks itself so the new Track keeps the full history, hands the fork a `$handoff` document plus the Track brief, and becomes the orchestrator again with the same Ledger.

The thread you're in becomes the manager; its old work moves into a copy of itself.

---

Roles, final names:

- **Orchestrator** — the one long-lived AFK thread. Never blocks.
- **Track** — a real thread with one scope, in the project of the repo it changes. You can open it. You grill in it.
- **Worker** — a short-lived subagent for one check, sweep, smoke or deploy wait. Never talks to the human.
- **Solo Thread** — what the orchestrator becomes when it goes solo. Not a Track: nobody sits above it.

Killed names: Conductor, coordinator, plain thread, stand down.

---

Why Tracks are real threads and not subagents: a subagent can't be grilled. The requirements grill is the one place I need to be live, and I need to be able to open that thread and type into it. Everything else (orchestrator, delivery) is AFK.

Only shaping needs the human. That's the whole economy of the pattern.

---

Delivery runs in the same thread as its grill. Option B was a fresh thread seeded from the spec and plan, which is a smaller context. I picked the grill thread: it keeps the nuance. My answer to that option was one word: "this".

---

The loop, first draft: Intake → Charter → Track graph → Dispatch → React → Integrate → Ship → Verify → Settle.

My reaction: "intake charter track what??"

Second draft, plain words: **Intake, Charter, Split, Spawn, Listen, Merge, Ship, Verify, Settle.**

It's not a line. It runs once to set up, then sits in **Listen**. Each event sends one Track through Merge, Ship or Verify and back to Listen.

---

Track lifecycle:

`proposed → shaping → shaped → delivering → in_review → gated → landed → shipped → verified → settled`

Side states: `stalled`, `parked`, `blocked_access`, `superseded`.

When a Track reports "grill closed", the orchestrator writes `delivering` and sends `$delivery-phase` itself. Unless I said "we do this later, hold on this closed grill".

---

Merge authority flips. `delivery-phase` never merges its own PR; its closeout says the human merges. Under the orchestrator, the Track reports `ready <PR> @ <head commit>` and the orchestrator merges. Only that exact commit, only after the repo's own checks and review tool are clean on it. If the head moved, wait for a new "ready".

---

"yes but make the skill agnostic on tooling. it can be whatever pr review check mechanism there is"

"keep in mind overall that this skill must be ofc agnostic"

---

Integration branches are not mandatory. Rule: only when the final PR would pass ~1.5 million changed lines. Above that, git diff cuts out and PR guides can't be generated, so implementation and review have to split into individual PRs onto one branch.

The engine rewrite was a 3–4 million line diff. That's when you need one.

Always squash. "rebases are fine." After the integration branch rebases, each Track rebases its own branch and reports a new ready commit. Each Track owns its branch.

---

Verification after deploy is a Worker's job, with the method that fits the change: an end-to-end browser check for UI, behavior verification for APIs, model checking for state and concurrency flows. CI green + deploy succeeded is not "verified".

---

Host-agnostic by construction. The skill names Capabilities, not tools:

| Capability | T3 Code tool |
| --- | --- |
| spawn a thread in a project, with a brief | `t3_thread_launch` |
| fork a thread | `t3_thread_transfer` (fork) |
| send a line to a thread | `t3_thread_send` |
| read a thread | `t3_thread_read` |
| run a Worker that wakes the orchestrator | `delegate_task` |
| watch a PR | `watch_pull_request` |
| ask for a secret | `request_secret` |

One reference file (`hosts.md`) is the only place host tools appear. A contract test checks that. A host that can't spawn or message threads can't orchestrate, so the orchestrator goes solo there.

---

The minimum host contract for this pattern: threads that can be spawned in another project, and threads that can send a line to each other. Without "send", there is no orchestrator. That's a short list, and most agent hosts still don't offer it.

---

Gotcha from the Home Repo side: the home repo in my case wasn't even a git repository. So the orchestrator's own Workers can't open worktrees there or run in another project. Rule: orchestrator Workers stay read-only and outside-in. A code change goes to the Track that owns the repo, or to a new small Track there.

---

Track brief, the whole thing:

```text
$<requirements-phase | delivery-phase | debugging-phase> <scope in one line>

You are a Track of the Orchestrator in thread <link>. Your scope: <scope and its boundaries>.
Depends on: <Tracks and the PRs or releases you need first, or "none">. Start branch: <branch>.
Run rules: <path to charter.md>. Read it before your first commit.

Report to the Orchestrator thread with one line at each state change, and only then:
started, grill closed (with the result's artifact links), ready (PR link and head commit),
blocked (the exact need), out-of-bounds decision (question, answer, how to reverse), done.
Send no acknowledgements.

Never merge: report "ready" with the head commit and the Orchestrator merges.
Settle every pending choice as an Autonomous Decision and report it; never call
AskUserQuestion, request_user_input or any other question tool.
```

The phase command is typed out in the first line because a model can't start a phase skill on its own.

---

The skill tree:

```text
orchestrator-phase/
├── SKILL.md
├── phases/
│   ├── router.md   recompute the next step from ledger.md + the new event
│   ├── intake.md   charter.md   split.md   spawn.md   listen.md
│   ├── merge.md    ship.md      verify.md  settle.md
│   ├── solo.md     reopen.md
└── references/
    ├── hosts.md    ledger.md    charter.md   track-brief.md   report.md
```

It's a Durable Workflow Graph: a router that recomputes the route from the Ledger and the current event, and one gate per loop step. Same architecture as the state-machine article. When it proposed that, my answer was "exaclty i was just about to tell you!"

---

Link to the previous article: "Reliable agent workflows need state machines" was about one skill run surviving resumes. This is the same idea one level up: a run that manages other runs. The Ledger is the handoff. The router is the router. Listen is the steady state.

---

Router precedence, in short: human steering needed → unclear run → conflicting evidence → new request (Intake) → reopen → not orchestrating → go solo → Charter → Split → Spawn → Listen → Merge → Ship → Verify → Settle → nothing due (checkpoint `listening`, end turn).

Freshness rule: a Track line is judged by its send time, never by arrival order. A PR state is read in this turn, not remembered.

---

Each rule maps to one failure:

| Failure | Rule |
| --- | --- |
| Question dialog blocks every Track message for hours | No question tools; Autonomous Decisions; non-blocking Needs-you items |
| Long hands-on turns; goal hook keeps re-entering | Short turns; Workers for waits; goals as Ledger exit criteria |
| Children don't wake the parent; failed launches are silent | Report contract in every brief; start check, stalled after 2 min |
| Asks for work it can do; relayed approval nobody checked | Fixed Human Gate list; relayed go checked against my words |
| Rules scattered in memory; sync style drifts | One Charter at the start |
| State lost at compaction | Track Ledger on disk, read every turn |
| Unreadable reports | Needs you / Changed / Running, names not codes |
| Ack noise | State changes only |
| Host tools differ and fail | Capabilities + one host binding file |
| Secrets in chat | Private secret request only |

---

Meta vignette: the design itself ran on the rules it was inventing.

- Retro of the 7-day thread, then brainstorm, then a requirements grill in 6 rounds (57 questions). Every round was plain chat: "agree all, or name the ones you change." No dialogs.
- I answered most rounds by quoting a line and adding a comment, the same move that worked on the old coordinator.
- When the grill closed: "agree all. now go implement all these changes and release new baseline."
- Three forks in parallel: one wrote the skill and its contract test, one changed the two phase skills to report to an orchestrator, one wrote the wiki pages.
- Retro started ~10:07. Baseline with the new skill published ~16:12. Same day.

---

Better meta vignette: the old orchestrator was still running while we designed its replacement. The last message in the design thread came from it, not from me: "Coordinator, from Stefan: finish this thread's work ASAP, fast mode everywhere…"

The retro thread was a Track of the thing it was writing the retro for.

---

Tool friction, the unglamorous list:

- thread launch failed twice on a schema error (`modelSelection.instanceId`)
- turning on fast mode took 19 separate configure calls
- "API Error 400: tool use concurrency" 4 times; I sent the same message 3 times
- a 429 rate limit hit both weekend check-ins; weekend autonomy effectively stopped Saturday morning

Not the pattern's fault, but every one of them costs a human round-trip in a system that is supposed to run without one.

---

Decisions I didn't expect to make in a design for agents:

- squash vs merge commit
- 2 minutes vs 10
- whether a quoted "go" relayed by another agent counts
- whether the orchestrator may create secrets (yes) or rotate them (no, that's a Needs-you item)

The pattern is mostly policy. The code is a few Markdown files.

---

Objection: "Isn't this just a project manager prompt?"

No — the difference is durability and authority. A prompt says "coordinate". The pattern says: these files are the state, this list is the only place you wait for a human, this is the exact commit you may merge, this is how you know a child started. Each of those came from a specific failure.

---

Objection: "Why not one big thread with subagents?"

Subagents can't be grilled by the human, don't survive as places you can open and read, and die with their parent's turn. Tracks are durable, inspectable, and live in the repo's own project, with their own worktrees.

---

Objection: "This costs a lot of tokens."

Yes. Seven days, my limits gone. The alternative was me, doing the coordination by hand across six threads, for a week.

---

Objection: "Autonomous merges are scary."

The scary part was the opposite: a coordinator that asked me about fix merges at 3am and then sat blocked for ten hours. The Human Gate list is short on purpose and it's written down. Everything outside it is reported after the fact, with how to reverse it.

---

Half-thought: the orchestrator's real job is to keep the human's attention for the decisions that need it. Production, new behavior, money, data. Everything else is noise for the human, and a blocking question about noise is the worst outcome.

---

Half-thought: "AFK" is a contract, not a mood. It means: no tool may wait on me, except through a list I can read.

---

Sharp lines, unsorted:

- The orchestrator's best state is idle.
- Don't stop asking. Stop blocking.
- A goal the agent can't amend outlives your intent.
- Rules learned by shouting don't survive compaction.
- If the state is on disk, the thread can live forever.
- Judge a message by when it was sent, not when it arrived.
- Merge the commit that was reported, not the one that's there now.
- The only test an LLM can't run on itself is "will this fit in my context".

---

Leftover, probably cut: after release, the wiki wouldn't deploy. Every wiki build for 42 days had run out of memory on Vercel's 8 GB build machine: every route eagerly bundled all ~650 compiled pages, 43 MB per chunk, ~15.6 GB peak. Lazy page loading plus fewer prerendered pages fixed it, still on Turbopack ("no use turbopack!"). Unrelated to orchestration, but it's the "the docs were done and nobody could read them" ending.

---

Leftover: when I asked for the wiki pages, I made them strip all history: "These docs pages must be agnostic of any history or reconstruction or something. Do not mention the harness engine rewrite, the PRs, nothing like that. No dates, no nothing." The wiki says what the pattern is. The article is where the story goes.

---

Leftover: the design kept a real list of what's still missing. The generated root prompt in consumer repos doesn't route to `$orchestrator-phase` yet (that list lives in the CLI and needs a CLI release). You start it by typing `$orchestrator-phase`.

---

Reference links for the article:

- Home Repo pattern: https://www.aihero.dev/the-home-repo-pattern
- Orchestration entrypoint: https://wiki.harness-intelligence.devpunks.com/docs/harness/entrypoints/orchestration
- Orchestrator Phase (rules and why): https://wiki.harness-intelligence.devpunks.com/docs/project/domains/orchestrator-phase
- Grill log / status / brief: https://wiki.harness-intelligence.devpunks.com/docs/project/grilling/orchestrator-phase-grill-log
- Previous article: /blog/reliable-agent-workflows-need-state-machines
