"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

// Parts marked with data-dither-in dither into view once, in the order given
// by --dither-order. Without script, or before this runs, they stay visible
// (see the html.js and dither-fallback rules in global.css).
export const DitherReveal = () => {
  const pathname = usePathname();

  useEffect(() => {
    const root = document.documentElement;
    root.classList.add("dither-observing");
    const finish = (event: AnimationEvent) => {
      if (
        event.animationName === "dither-appear" &&
        event.target instanceof HTMLElement &&
        event.target.dataset.ditherIn !== undefined
      ) {
        event.target.dataset.ditherIn = "done";
      }
    };
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting && entry.target instanceof HTMLElement) {
          entry.target.dataset.ditherIn = "visible";
          observer.unobserve(entry.target);
        }
      }
    });
    for (const element of document.querySelectorAll<HTMLElement>("[data-dither-in]")) {
      if (element.dataset.ditherIn !== "done" && element.dataset.ditherIn !== "visible") {
        observer.observe(element);
      }
    }
    document.addEventListener("animationend", finish);
    return () => {
      observer.disconnect();
      document.removeEventListener("animationend", finish);
    };
  }, [pathname]);

  return null;
};
