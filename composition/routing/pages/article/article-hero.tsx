import { WorkflowMap } from "../../../../entities/article";

interface ArticleRouteHeroProps {
  author: string;
  publishedAt: string;
  publishedLabel: string;
  seed: string;
  title: string;
}

export const ArticleRouteHero = ({
  author,
  publishedAt,
  publishedLabel,
  seed,
  title,
}: ArticleRouteHeroProps) => (
  <header
    className="route-map-surface relative isolate -mt-[var(--nav-height)] flex min-h-[max(680px,100lvh)] flex-col justify-end overflow-hidden pt-[var(--nav-height)]"
    data-dither-surface=""
    data-under-nav=""
  >
    <WorkflowMap seed={seed} />
    <div className="frame relative z-20 pb-[clamp(40px,8vh,96px)]">
      <div className="w-fit max-w-[min(100%,1080px)] cursor-auto">
        <h1
          className="m-0 max-w-[24ch] text-[clamp(34px,5vw,80px)] leading-[1] font-semibold tracking-[-0.045em] text-balance text-[var(--text-primary)]"
          data-dither-hero=""
          data-knockout=""
        >
          {title}
        </h1>
        <p
          className="font-pixel m-0 mt-6 flex flex-wrap items-center gap-x-3 gap-y-1 text-[14px] text-[var(--text-primary)]"
          data-dither-hero=""
          data-dither-order="1"
          data-knockout=""
        >
          <span>By {author}</span>
          <span aria-hidden="true" className="inline-block size-[6px] bg-[var(--accent)]" />
          <time dateTime={publishedAt}>{publishedLabel}</time>
        </p>
      </div>
    </div>
    <p
      className="font-pixel absolute right-[var(--frame)] bottom-[clamp(24px,4vh,44px)] z-20 m-0 text-[14px] text-[var(--text-secondary)] max-[767px]:hidden"
      data-knockout=""
    >
      Click the map to reroute the agent.
    </p>
  </header>
);
