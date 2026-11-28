import { BlogPosts, getBlogPosts } from "../../../../entities/article";
import { DitherForest } from "../../../../modules/forest";

export const HomePage = () => {
  const posts = getBlogPosts();

  return (
    <>
      <section
        className="relative isolate -mt-[var(--nav-height)] flex min-h-[max(680px,100svh)] flex-col overflow-hidden pt-[var(--nav-height)]"
        data-dither-surface=""
        data-under-nav=""
      >
        <DitherForest />
        <div className="frame relative z-10 flex flex-1 flex-col justify-center pt-[clamp(40px,8vh,96px)] pb-[clamp(112px,18vh,200px)]">
          <h1
            className="m-0 max-w-[11ch] text-[clamp(60px,9.2vw,148px)] leading-[0.9] font-semibold tracking-[-0.05em] text-[var(--text-primary)]"
            data-knockout=""
          >
            Stefan Garofalo
          </h1>
          <div className="mt-[clamp(28px,4.5vh,48px)] max-w-[560px] min-[640px]:max-w-[min(560px,60vw)]">
            <div
              className="flex flex-col gap-4 text-[18px] leading-[1.6] text-[var(--text-primary)]"
              data-knockout=""
            >
              <p className="m-0">
                I&apos;m a Founding Engineer at{" "}
                <a className="pixel-link" href="https://devpunks.com">
                  Devpunks
                </a>{" "}
                on the{" "}
                <a className="pixel-link" href="https://collective-intelligence.io/">
                  Collective Intelligence
                </a>{" "}
                core team, with four years of experience as a full-stack engineer. I&apos;m part of
                a high-agency team driving architecture and feature decisions across the platform. I
                also build and maintain a software factory.
              </p>
              <p className="m-0">
                I love programming and science. Huge{" "}
                <a className="pixel-link" href="https://effect.website">
                  Effect
                </a>{" "}
                fan, football fan too.
              </p>
            </div>
            <a
              className="pixel-button mt-9"
              data-dither-hero=""
              data-knockout="box"
              href="#articles"
            >
              Read the articles
              <svg
                aria-hidden="true"
                className="pixel-button-arrow pixel-svg"
                height="15"
                viewBox="0 0 5 5"
                width="15"
              >
                <path
                  d="M2 0h1v3H2zM0 2h1v1H0zM4 2h1v1H4zM1 3h3v1H1zM2 4h1v1H2z"
                  fill="currentColor"
                />
              </svg>
            </a>
          </div>
          <p
            className="font-pixel absolute right-[var(--frame)] bottom-[clamp(24px,4vh,44px)] m-0 text-[14px] text-[var(--text-secondary)] max-[767px]:hidden"
            data-knockout=""
          >
            <span className="theme-only-dark">Your cursor is a lantern.</span>
            <span className="theme-only-light">Your cursor is the wind.</span>
          </p>
        </div>
      </section>
      <section
        aria-labelledby="articles"
        className="frame pt-[clamp(72px,10vw,160px)] pb-[clamp(96px,12vw,200px)]"
      >
        <h2
          className="m-0 mb-[clamp(32px,4vw,56px)] text-[clamp(36px,4.4vw,64px)] leading-none font-semibold tracking-[-0.04em]"
          data-dither-in=""
          id="articles"
        >
          Articles
        </h2>
        <BlogPosts headingLevel="h3" posts={posts} />
      </section>
    </>
  );
};
