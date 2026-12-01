# Rule Registry

Every project rule and every Pack rule. Read the row whose path or task trigger matches your work, then apply that rule file. Project rules live in `.agents/rules/<scope>/`; `.agents/rules/packs/` belongs to `hi update`.

| id | scope | path trigger | task trigger | tags | file |
| --- | --- | --- | --- | --- | --- |
| `site/canonical-article-source` | site | `articles/**`, `entities/article/**`, `composition/routing/pages/**`, `app/blog/**`, `app/rss/**`, `app/sitemap.ts`, `app/og/**`, `app/page.tsx` | add, rename, or publish an article; change article frontmatter or how it reaches a public output | articles, seo | [site/canonical-article-source.md](site/canonical-article-source.md) |
| `site/engineering-article-craft` | site | `articles/**` | writing, shaping, humanizing, or revising a public engineering article | articles, writing | [site/engineering-article-craft.md](site/engineering-article-craft.md) |

## Pack rules

No installed Pack has a rule.
