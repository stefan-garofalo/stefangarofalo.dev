import Link from "next/link";
import { formatDate, getBlogPosts } from "app/blog/utils";
import { DitherRouteMap } from "./dither-route-map";
import { ScrambleText } from "./scramble-text";

type Post = ReturnType<typeof getBlogPosts>[number];

interface BlogPostsProps {
  headingLevel?: "h2" | "h3";
  posts?: Post[];
}

const byNewest = (a: Post, b: Post) =>
  new Date(b.metadata.publishedAt).getTime() - new Date(a.metadata.publishedAt).getTime();

// Each article gets its own terrain: the map is seeded by the slug, and its
// agent keeps searching its routes while the card is on screen.
export const BlogPosts = ({ headingLevel = "h2", posts }: BlogPostsProps = {}) => {
  const Heading = headingLevel;
  const allPosts = (posts ?? getBlogPosts()).toSorted(byNewest);

  return (
    <ul className="m-0 flex list-none flex-col gap-[clamp(48px,6vw,96px)] p-0">
      {allPosts.map((post) => (
        <li key={post.slug}>
          <Link
            className="post-card group grid grid-cols-[minmax(0,7fr)_minmax(0,5fr)] items-center gap-[clamp(24px,4vw,64px)] text-[var(--text-primary)] no-underline max-[900px]:grid-cols-1"
            data-dither-surface=""
            href={`/blog/${post.slug}`}
          >
            <div
              className="post-card-map relative aspect-[16/10] overflow-hidden bg-[var(--surface)]"
              data-dither-in=""
            >
              <DitherRouteMap mode="preview" seed={post.slug} />
            </div>
            <div className="flex flex-col gap-5">
              <Heading
                data-dither-in=""
                data-dither-order="1"
                className="m-0 text-[clamp(30px,3vw,46px)] leading-[1.05] font-semibold tracking-[-0.035em] text-balance"
              >
                <ScrambleText text={post.metadata.title} />
              </Heading>
              <p
                data-dither-in=""
                data-dither-order="2"
                className="m-0 max-w-[52ch] text-[17px] leading-[1.6] text-[var(--text-primary)]"
              >
                {post.metadata.summary}
              </p>
              <div
                className="flex flex-wrap items-center gap-x-5 gap-y-2"
                data-dither-in=""
                data-dither-order="3"
              >
                <span className="font-pixel post-card-cta inline-flex w-fit items-center gap-3 text-[17px]">
                  Read the article
                  <svg
                    aria-hidden="true"
                    className="pixel-svg"
                    height="14"
                    viewBox="0 0 5 5"
                    width="14"
                  >
                    <path
                      d="M0 2h3v1H0zM2 0h1v1H2zM3 1h1v1H3zM4 2h1v1H4zM3 3h1v1H3zM2 4h1v1H2z"
                      fill="currentColor"
                    />
                  </svg>
                </span>
                <time
                  className="font-pixel text-[14px] text-[var(--text-secondary)]"
                  dateTime={post.metadata.publishedAt}
                >
                  {formatDate(post.metadata.publishedAt)}
                </time>
              </div>
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
};
