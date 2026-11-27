# site/canonical-article-source

- **id:** `site/canonical-article-source`
- **authority:** Code Evidence: `getBlogPosts()` in `app/blog/utils.ts` reads only `articles/<dir>/article-v2.md`; `app/page.tsx`, `app/components/posts.tsx`, `app/blog/[slug]/page.tsx`, `app/rss/route.ts`, and `app/sitemap.ts` consume it.

## Requirement

Each published article body and its frontmatter live in exactly one file, `articles/<dir>/article-v2.md`, and every public output (blog index, article route, RSS, sitemap, JSON-LD, Open Graph) reads them through `getBlogPosts()`.

## Activation

- **Path trigger:** `articles/**`, `app/blog/**`, `app/rss/**`, `app/sitemap.ts`, `app/og/**`, `app/page.tsx`, `app/components/posts.tsx`
- **Task trigger:** adding, renaming, or publishing an article; changing article frontmatter fields; changing how article metadata reaches a public output.

## Verification

- `pnpm build` prerenders each article route from `generateStaticParams`.
- Every new or renamed frontmatter field reaches the blog index, article route, RSS, sitemap, and metadata in the same change.
- No article body is copied under `app/`.

## Exceptions

Working notes and publication material beside `article-v2.md` are not published and do not count as a second source.
