"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

// Over a hero scene the navigation floats on the artwork; once the page
// scrolls, its plate dithers back in so links stay readable over content.
export const NavOverlay = () => {
  const pathname = usePathname();

  useEffect(() => {
    const nav = document.querySelector<HTMLElement>("#nav");
    if (!nav) {
      return;
    }
    const hero = document.querySelector("main [data-under-nav]");
    // Two thresholds, so a small scroll or an overscroll bounce near the top
    // cannot flip the plate back and forth and restart its dither. The first
    // decision on a page that opens floating rests without any dither.
    const update = () => {
      const current = nav.dataset.overlay;
      const floating = current === "true" || current === "rest";
      const overlay = Boolean(hero) && window.scrollY < (floating ? 32 : 8);
      if (current === undefined) {
        nav.dataset.overlay = overlay ? "rest" : "false";
      } else if (overlay !== floating) {
        nav.dataset.overlay = String(overlay);
      }
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, [pathname]);

  return null;
};
