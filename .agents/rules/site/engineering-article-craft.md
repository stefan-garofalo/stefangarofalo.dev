# site/engineering-article-craft

- **id:** `site/engineering-article-craft`
- **authority:** Editorial retro of `articles/Orchestrating Agent Threads/article-v2.md` ([PR #1](https://github.com/stefan-garofalo/stefangarofalo.dev/pull/1)) and [`wiki/content/docs/project/public-docs/engineering-article-playbook.mdx`](../../../wiki/content/docs/project/public-docs/engineering-article-playbook.mdx).

## Requirement

Produce and revise every public engineering article (`articles/<dir>/article-v2.md`) using the six-stage pipeline in [`engineering-article-playbook.mdx`](../../../wiki/content/docs/project/public-docs/engineering-article-playbook.mdx): `fragments` -> `beats` -> `shape` -> `draft` -> `theory/machinery strip + blader/humanizer audit` -> `TkDodo eng-to-eng pass`.

Write transferable theory in peer-to-peer engineering prose: state what the pieces are and how to design them, keep invariants while stripping private setup machinery and assumed runtime behavior, and anchor new role names in familiar harness primitives.

## Activation

- **Path trigger:** `articles/**`
- **Task trigger:** writing, shaping, humanizing, or revising a public engineering article.

## Verification

- Every external tool or capability claim in `article-v2.md` is verified against primary documentation.
- Zero private-skill mode names, personal diary narration, or bespoke setup mechanics remain in `article-v2.md`.
- The playbook's `blader/humanizer` regex check returns 0 matches on `article-v2.md` after the final TkDodo wording pass.
- `pnpm lint && pnpm build` succeeds and SSG-prerenders `/blog/<slug>`.

## Exceptions

Intermediate writer artifacts (`fragments.md`, `beats.md`, `shape.md`) hold working structure and skip the final TkDodo prose and humanizer grep pass; only `article-v2.md` must pass every check.
