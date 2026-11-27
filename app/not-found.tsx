import Link from "next/link";
import { DitherRouteMap } from "./components/dither-route-map";

export default function NotFound() {
  return (
    <section className="frame grid grid-cols-[minmax(0,5fr)_minmax(0,7fr)] items-center gap-[clamp(24px,4vw,64px)] pt-[clamp(48px,8vw,128px)] pb-[clamp(96px,12vw,200px)] max-[900px]:grid-cols-1">
      <div>
        <h1 className="m-0 text-[clamp(48px,7vw,112px)] leading-[0.92] font-semibold tracking-[-0.045em]">
          No route found
        </h1>
        <p className="mt-6 mb-9 max-w-[42ch] text-[18px] leading-[1.6]">
          The page you asked for is not on this map. The agent is still searching; you can head back
          to the articles.
        </p>
        <Link className="pixel-button" href="/#articles">
          Back to the articles
        </Link>
      </div>
      <div
        className="relative aspect-[16/10] overflow-hidden bg-[var(--surface)]"
        data-dither-surface=""
      >
        <DitherRouteMap mode="preview" seed="404" />
      </div>
    </section>
  );
}
