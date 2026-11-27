import Link from "next/link";
import { NavOverlay } from "./nav-overlay";
import { ScrambleText } from "../../../../modules/dither";
import { ThemeToggle } from "./theme-toggle";

export const Navbar = () => (
  <nav
    aria-label="Primary navigation"
    className="site-nav sticky top-0 z-40"
    data-knockout-pinned=""
    id="nav"
  >
    <span aria-hidden="true" className="site-nav-plate">
      <span className="dither-fringe top-full" />
    </span>
    <div className="frame relative flex h-[var(--nav-height)] items-center justify-between gap-6">
      <Link
        className="font-pixel text-[17px] leading-none tracking-[-0.01em] text-[var(--text-primary)] no-underline"
        data-knockout=""
        href="/"
      >
        <ScrambleText text="Stefan Garofalo" />
      </Link>
      <div className="flex items-center gap-2 text-[14px]">
        <Link
          className="font-pixel px-3 py-2 text-[var(--text-primary)] no-underline transition-colors hover:bg-[var(--accent)] hover:text-[var(--accent-ink)]"
          data-knockout=""
          href="/#articles"
        >
          <ScrambleText text="Articles" />
        </Link>
        <ThemeToggle />
      </div>
    </div>
    <NavOverlay />
  </nav>
);
