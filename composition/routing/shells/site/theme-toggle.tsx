"use client";

import { useRef, useSyncExternalStore } from "react";
import { observeTheme, prefersReducedMotion } from "../../../../modules/dither";

type Theme = "dark" | "light";

const STORAGE_KEY = "theme";
// The dissolve lasts 720ms; past this the transition state is cleared anyway.
const TRANSITION_TIMEOUT = 1500;

const readTheme = (): Theme =>
  document.documentElement.dataset.theme === "light" ? "light" : "dark";

const flip = (theme: Theme): Theme => (theme === "light" ? "dark" : "light");

const applyTheme = (theme: Theme) => {
  const root = document.documentElement;
  root.dataset.theme = theme;
  root.style.colorScheme = theme;
  try {
    window.localStorage.setItem(STORAGE_KEY, theme);
  } catch {
    // The theme still applies when storage is unavailable.
  }
};

const LABELS = {
  dark: "Sunrise: switch to day",
  light: "Sunset: switch to night",
} satisfies Record<Theme, string>;

// Night is the default; the label always follows the document's theme.
export const ThemeToggle = () => {
  const theme = useSyncExternalStore(observeTheme, readTheme, () => null);
  const transition = useRef<ThemeViewTransition | null>(null);
  // The theme the running transition is heading for; a second click updates
  // it, so the newest choice always wins.
  const target = useRef<Theme>("dark");

  const finish = () => {
    document.documentElement.classList.remove("theme-transitioning");
    transition.current = null;
  };

  const toggleTheme = () => {
    if (transition.current) {
      target.current = flip(target.current);
      transition.current.skipTransition();
      applyTheme(target.current);
      finish();
      return;
    }
    target.current = flip(readTheme());
    if (prefersReducedMotion() || !document.startViewTransition) {
      applyTheme(target.current);
      return;
    }
    document.documentElement.classList.add("theme-transitioning");
    try {
      const running = document.startViewTransition(() => applyTheme(target.current));
      transition.current = running;
      const settle = () => {
        if (transition.current === running) {
          finish();
        }
      };
      const awaitFinish = async () => {
        try {
          await running.finished;
        } finally {
          settle();
        }
      };
      void awaitFinish();
      window.setTimeout(settle, TRANSITION_TIMEOUT);
    } catch {
      finish();
      applyTheme(target.current);
    }
  };

  const label = theme === null ? "Toggle day and night" : LABELS[theme];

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
};
