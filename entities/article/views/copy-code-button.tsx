"use client";

import { useEffect, useRef, useState } from "react";

type CopyStatus = "idle" | "copied" | "failed";

const LABELS = {
  copied: { announcement: "Code copied to clipboard", label: "Copied" },
  failed: { announcement: "Copy failed, try again", label: "Copy failed" },
  idle: { announcement: "Copy code to clipboard", label: "Copy" },
} satisfies Record<CopyStatus, { announcement: string; label: string }>;

const copyWithSelection = (text: string) => {
  const previouslyFocused = document.activeElement;
  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.setAttribute("readonly", "");
  textarea.style.position = "fixed";
  textarea.style.inset = "0 auto auto -9999px";
  document.body.append(textarea);
  textarea.select();
  let copied = false;
  try {
    copied = document.execCommand("copy");
  } catch {
    copied = false;
  } finally {
    textarea.remove();
    if (previouslyFocused instanceof HTMLElement) {
      previouslyFocused.focus();
    }
  }
  return copied;
};

const copyText = async (text: string) => {
  if (!navigator.clipboard?.writeText) {
    return copyWithSelection(text);
  }
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return copyWithSelection(text);
  }
};

// Copies the code block it sits beside, read from the page at click time.
export const CopyCodeButton = () => {
  const [status, setStatus] = useState<CopyStatus>("idle");
  const resetTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (resetTimer.current) {
        clearTimeout(resetTimer.current);
      }
    },
    [],
  );

  const handleCopy = async (event: React.MouseEvent<HTMLButtonElement>) => {
    const code = event.currentTarget.parentElement?.querySelector("pre")?.textContent ?? "";
    const copied = await copyText(code.replace(/\n$/u, ""));
    setStatus(copied ? "copied" : "failed");
    if (resetTimer.current) {
      clearTimeout(resetTimer.current);
    }
    resetTimer.current = setTimeout(() => {
      setStatus("idle");
    }, 2000);
  };

  return (
    <button
      aria-label={LABELS[status].announcement}
      className="font-pixel absolute right-2 top-2 bg-[var(--surface-strong)] px-2.5 py-1 text-xs text-[var(--text-secondary)] transition-colors hover:bg-[var(--accent)] hover:text-[var(--accent-ink)] active:translate-y-px"
      onClick={handleCopy}
      type="button"
    >
      <span aria-live="polite">{LABELS[status].label}</span>
    </button>
  );
};
