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
    const update = () => {
      const hero = document.querySelector("main [data-under-nav]");
      nav.dataset.overlay = hero && window.scrollY < 24 ? "true" : "false";
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, [pathname]);

  return null;
};
