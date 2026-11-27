# Repository Guidance

Read the nearest `AGENTS.md` from the repository root through every touched scope. Keep changes surgical and preserve the public site's writing-first purpose. Before you edit, read [`.agents/rules/index.md`](.agents/rules/index.md) and apply every rule its triggers activate.

## Surface Map

- `app/` is the production Next.js App Router site. Its route files only connect `composition/routing`; the site code follows the frontend layer model in `composition/` (shell, page templates, feeds), `entities/article/` (article source and views) and `modules/` (dither and forest engines). It owns public pages, navigation, blog rendering, RSS, sitemap, robots, metadata, Open Graph output, analytics, and visual design. Use `next-best-practices`, `next-cache-components`, `async-react-patterns`, `quality-types`, `frontend-domain-structure`, and `design-taste-frontend` when their concerns are touched.
- `articles/*/article-v2.md` is the canonical article source. Keep working notes and publication material beside it.
- `wiki/` is the dedicated internal Next.js/Fumadocs workspace for project specs, decisions, runbooks, and routed knowledge. Follow `wiki/AGENTS.md`; keep wiki content out of the public blog.
- `.agents/` is the neutral source for shared guidance, skills, hooks, rules, lint plugins, and the subagent manifest. `.devpunks/settings.json` is the Harness source of truth; `hi update` renders every other `.devpunks/` file again. Change settings, then run `hi update`, instead of editing Built files.
- `.claude/`, `.codex/`, `.cursor/`, and `.opencode/` are harness projections. `hi update` rebuilds their agent files from `.agents/subagents/manifest.mjs`; edit the manifest, not the projections.
- `oxlint.config.ts` is Built by `hi update`. Put project lint rules in `oxlint.local.ts`.
- `opensrc/` contains source-inspection index cards only. Upstream checkouts stay in the global opensrc cache.

## Workflow Routing

- Start Finder only when a human explicitly invokes `business-finder` or `functional-finder`.
- Route unclear requirements or unresolved product decisions through `requirements-phase`.
- Route evidence-backed product design through `design-phase`.
- Route scoped implementation from an accepted issue, spec, or plan through `delivery-phase`.
- Route runtime failures and broken local or production-like flows through `debugging-phase`.
- Route branch, pull request, and code review through `review-phase`: one fresh reviewer reports at most five P0-P2 findings with file and line references; route deeper redesign to `improve-codebase-architecture`.
- Route proven setup, workflow, contract, architecture, or operational knowledge through `docs-ingest-phase`.
- Route readonly investigations that split across independent surfaces or hypotheses through `parallel-research`.
- Before relying on subagents, verify project agent settings, `.agents/subagents/manifest.mjs`, and the selected specialist's owned paths, guidance files, and skills. Hand implementation to scoped workers in plan-derived waves; launch every unblocked task whose write scope is disjoint. The parent coordinates, reviews, validates, and advances the graph.

## Cross-Surface Contracts

- Keep each canonical article's frontmatter, route generation, RSS, sitemap, metadata, JSON-LD, and Open Graph output aligned.
- Keep public-site behavior in `app/` and internal operational knowledge in `wiki/`.
- Keep `.devpunks/settings.json`, authored `AGENTS.md` files, the subagent manifest, and `.agents/rules/index.md` aligned; `hi update` derives everything else.
- Preserve production URLs and deployment assumptions when changing metadata, callbacks, origins, feeds, or local development configuration.

## Validation Routing

- Run the narrowest check for the touched surface first.
- For the public site, use `pnpm build` and `pnpm lint`; add browser validation for user-facing behavior.
- For the wiki, use its `check`, `check-types`, and `build` scripts as applicable.
- After prompt, hook, skill, rule, or subagent manifest changes, run `hi update`, then `hi check --json`.
- Record blockers when an expected validation cannot run.

## Source, URLs, and Documentation

- Prefer official documentation. Read the matching `opensrc/<package>.md` card and inspect source only when framework or runtime behavior remains material and unclear.
- Use Portless stable local subdomains in examples and configuration instead of hard-coded `localhost:<port>` URLs.
- When work changes setup, workflow, contracts, architecture, deployment behavior, or other non-obvious behavior, update the relevant wiki page or runbook through `docs-ingest-phase`.
