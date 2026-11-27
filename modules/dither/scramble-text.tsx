"use client";

import { useEffect, useRef } from "react";
import { prefersReducedMotion } from "./core";

// The density ramp the site's old ASCII forest was drawn with.
const GLYPHS = ".:-=+*#%@";

interface ScrambleTextProps {
  text: string;
}

// Text that decodes through a glyph-density ramp, left to right: once when it
// first scrolls into view, and again whenever its link is hovered or focused.
// Every real letter stays in the layout; while it scrambles, the letter is
// hidden and its cipher glyph is painted over the same slot (see the
// [data-scramble-char] rules in global.css), so nothing reflows.
export const ScrambleText = ({ text }: ScrambleTextProps) => {
  const visualRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const visual = visualRef.current;
    if (!visual || prefersReducedMotion()) {
      return;
    }
    const cells = [...visual.querySelectorAll<HTMLElement>("[data-scramble-char]")];
    const trigger = visual.closest<HTMLElement>("a, button") ?? visual;
    let frame = 0;
    let startTime = 0;
    const duration = Math.min(900, 260 + cells.length * 14);

    const settle = () => {
      for (const cell of cells) {
        delete cell.dataset.glyph;
      }
    };

    const paint = (now: number) => {
      const progress = Math.min(1, (now - startTime) / duration);
      const revealed = Math.floor(progress * cells.length);
      for (const [index, cell] of cells.entries()) {
        if (index < revealed) {
          delete cell.dataset.glyph;
        } else {
          cell.dataset.glyph = GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
        }
      }
      if (progress < 1) {
        frame = requestAnimationFrame(paint);
      }
    };

    const play = () => {
      cancelAnimationFrame(frame);
      startTime = performance.now();
      frame = requestAnimationFrame(paint);
    };

    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        play();
        observer.disconnect();
      }
    });
    observer.observe(visual);
    // A tap fires pointerenter and focus too; replay only for a hovering mouse
    // or keyboard focus, so touch never triggers the hover effect.
    const handleEnter = (event: PointerEvent) => {
      if (event.pointerType === "mouse") {
        play();
      }
    };
    const handleFocus = () => {
      if (trigger.matches(":focus-visible")) {
        play();
      }
    };
    trigger.addEventListener("pointerenter", handleEnter);
    trigger.addEventListener("focus", handleFocus);

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      trigger.removeEventListener("pointerenter", handleEnter);
      trigger.removeEventListener("focus", handleFocus);
      settle();
    };
  }, [text]);

  return (
    <>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true" ref={visualRef}>
        {Array.from(text, (character, position) =>
          character.trim() === "" ? (
            character
          ) : (
            <span data-scramble-char="" key={`${position}:${character}`}>
              {character}
            </span>
          ),
        )}
      </span>
    </>
  );
};
