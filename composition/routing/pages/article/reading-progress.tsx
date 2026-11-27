"use client";

import { useEffect, useRef } from "react";

// A dithered bar under the navigation that fills as the article is read. The
// bar is moved to <body> so it paints above the nav's dither fringe (inside
// <main> it would sit in main's lower stacking context).
export const ReadingProgress = () => {
  const anchorRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const article = anchorRef.current?.closest("article");
    if (!article) {
      return;
    }
    const track = document.createElement("span");
    track.className = "reading-progress";
    track.setAttribute("aria-hidden", "true");
    const fill = document.createElement("span");
    fill.className = "reading-progress-fill";
    track.append(fill);
    document.body.append(track);

    let frame = 0;
    const update = () => {
      frame = 0;
      const bounds = article.getBoundingClientRect();
      const total = Math.max(1, bounds.height - window.innerHeight);
      const progress = Math.min(1, Math.max(0, -bounds.top / total));
      fill.style.transform = `scaleX(${progress})`;
    };
    const schedule = () => {
      if (!frame) {
        frame = requestAnimationFrame(update);
      }
    };
    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      track.remove();
    };
  }, []);

  return <span aria-hidden="true" hidden ref={anchorRef} />;
};
