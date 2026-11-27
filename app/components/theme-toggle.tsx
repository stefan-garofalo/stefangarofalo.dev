"use client";

import { useEffect, useRef, useState } from "react";

const THEME_STORAGE_KEY = "theme";

type Theme = "dark" | "light";

interface ViewTransition {
  finished: Promise<unknown>;
}

type ViewTransitionDocument = Document & {
  startViewTransition?: (update: () => void) => ViewTransition;
};

function applyTheme(theme: Theme) {
  const root = document.documentElement;
  root.dataset.theme = theme;
  root.style.colorScheme = theme;
}

export function ThemeToggle() {
  const [theme, setTheme] = useState<Theme | null>(null);
  const transitionActive = useRef(false);

  const cleanupTransition = () => {
    document.documentElement.classList.remove("theme-transitioning");
    transitionActive.current = false;
  };

  useEffect(() => {
    // Night is the default; only a stored choice switches to day.
    setTheme(document.documentElement.dataset.theme === "light" ? "light" : "dark");
    return cleanupTransition;
  }, []);

  const toggleTheme = () => {
    if (transitionActive.current) {
      return;
    }

    const nextTheme = document.documentElement.dataset.theme === "light" ? "dark" : "light";
    const commitTheme = () => {
      applyTheme(nextTheme);
      setTheme(nextTheme);
      try {
        window.localStorage.setItem(THEME_STORAGE_KEY, nextTheme);
      } catch {
        // The theme still applies when storage is unavailable.
      }
    };
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const viewTransitionDocument = document as ViewTransitionDocument;

    if (reducedMotion || !viewTransitionDocument.startViewTransition) {
      commitTheme();
      return;
    }

    transitionActive.current = true;
    document.documentElement.classList.add("theme-transitioning");

    try {
      const transition = viewTransitionDocument.startViewTransition.call(document, commitTheme);
      transition.finished.then(cleanupTransition, cleanupTransition);
    } catch {
      commitTheme();
      cleanupTransition();
    }
  };

  let label = "Toggle day and night";
  if (theme === "dark") {
    label = "Sunrise: switch to day";
  } else if (theme === "light") {
    label = "Sunset: switch to night";
  }

  return (
    <button
      aria-label={label}
      className="font-pixel inline-flex h-10 cursor-pointer items-center gap-2 border-0 bg-transparent px-3 text-[14px] text-[var(--text-primary)] transition-colors hover:bg-[var(--accent)] hover:text-[var(--accent-ink)] active:translate-y-[3px]"
      data-knockout=""
      onClick={toggleTheme}
      title={label}
      type="button"
    >
      <svg
        aria-hidden="true"
        className="theme-only-dark pixel-svg text-[var(--accent)]"
        height="18"
        viewBox="0 0 12 12"
        width="18"
      >
        <path
          d="M5 0h2v2H5zM5 10h2v2H5zM0 5h2v2H0zM10 5h2v2h-2zM1 1h2v2H1zM9 1h2v2H9zM1 9h2v2H1zM9 9h2v2H9zM4 3h4v1H4zM3 4h6v4H3zM4 8h4v1H4z"
          fill="currentColor"
        />
      </svg>
      <svg
        aria-hidden="true"
        className="theme-only-light pixel-svg text-[var(--accent)]"
        height="18"
        viewBox="0 0 12 12"
        width="18"
      >
        <path
          d="M4 1h4v1H4zM2 2h3v1H2zM1 3h3v2H1zM1 5h2v2H1zM1 7h3v2H1zM2 9h4v1H2zM4 10h5v1H4zM8 9h2v1H8zM9 8h2v1H9z"
          fill="currentColor"
        />
      </svg>
      <span className="theme-only-dark max-[420px]:hidden">Sunrise</span>
      <span className="theme-only-light max-[420px]:hidden">Sunset</span>
    </button>
  );
}
