"use client";

import { MinusIcon, PlusIcon, RotateCcwIcon } from "lucide-react";
import { useRef, useState } from "react";
import type {
  KeyboardEvent as ReactKeyboardEvent,
  PointerEvent as ReactPointerEvent,
  WheelEvent as ReactWheelEvent,
} from "react";
import { Button } from "../../../ui/button";
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "../../../ui/dialog";

// Click an article image to open it over the page, bigger, with zoom and pan.
// A figure with a day variant keeps both, so the viewer follows the theme too.

export interface ViewerImage {
  height?: number;
  src: string;
  theme: "" | "theme-only-dark" | "theme-only-light";
  width?: number;
}

interface ImageViewerProps {
  alt: string;
  images: ViewerImage[];
}

const MIN_SCALE = 1;
const MAX_SCALE = 4;
const STEP = 1.5;

const clamp = (scale: number) => Math.min(MAX_SCALE, Math.max(MIN_SCALE, scale));

export const ImageViewer = ({ alt, images }: ImageViewerProps) => {
  const [view, setView] = useState({ scale: 1, x: 0, y: 0 });
  const drag = useRef<{ x: number; y: number } | null>(null);

  // Zoom from the latest scale, so quick repeated clicks and wheel ticks add up.
  const zoom = (toScale: (scale: number) => number) =>
    setView((current) => {
      const scale = clamp(toScale(current.scale));
      // Back at fit size, the image recentres.
      return scale === 1 ? { scale: 1, x: 0, y: 0 } : { ...current, scale };
    });
  const reset = () => setView({ scale: 1, x: 0, y: 0 });

  const handleWheel = (event: ReactWheelEvent) => {
    zoom((scale) => scale * (event.deltaY < 0 ? 1.15 : 1 / 1.15));
  };

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (view.scale > 1) {
      event.currentTarget.setPointerCapture(event.pointerId);
      drag.current = { x: event.clientX - view.x, y: event.clientY - view.y };
    }
  };

  const handlePointerMove = (event: ReactPointerEvent) => {
    const start = drag.current;
    if (start) {
      setView((current) => ({
        ...current,
        x: event.clientX - start.x,
        y: event.clientY - start.y,
      }));
    }
  };

  const handlePointerUp = () => {
    drag.current = null;
  };

  const handleKey = (event: ReactKeyboardEvent) => {
    if (event.key === "+" || event.key === "=") {
      zoom((scale) => scale * STEP);
    } else if (event.key === "-") {
      zoom((scale) => scale / STEP);
    } else if (event.key === "0") {
      reset();
    }
  };

  const cursor = view.scale > 1 ? "cursor-grab active:cursor-grabbing" : "cursor-zoom-in";

  return (
    <Dialog onOpenChange={reset}>
      <DialogTrigger
        render={
          <button
            aria-label={`Open image: ${alt}`}
            className="image-viewer-trigger my-8 block w-full cursor-zoom-in border-0 bg-transparent p-0"
            type="button"
          />
        }
      >
        {images.map((image) => (
          // Markdown images carry no intrinsic size, which next/image requires.
          // oxlint-disable-next-line nextjs/no-img-element
          <img
            alt={alt}
            className={`h-auto w-full bg-[var(--surface)] ${image.theme}`.trim()}
            data-dither-in=""
            decoding="async"
            height={image.height}
            key={image.src}
            loading="lazy"
            src={image.src}
            width={image.width}
          />
        ))}
      </DialogTrigger>
      <DialogContent
        className="image-viewer top-0 left-0 flex h-[100dvh] w-screen max-w-none translate-x-0 translate-y-0 flex-col gap-0 rounded-none bg-[var(--background)] p-0 ring-0 sm:max-w-none"
        onKeyDown={handleKey}
      >
        <DialogTitle className="sr-only">{alt}</DialogTitle>
        <div
          className={`relative flex min-h-0 flex-1 touch-none items-center justify-center overflow-hidden p-[var(--frame)] ${cursor}`}
          onDoubleClick={() => (view.scale > 1 ? reset() : zoom(() => 2))}
          onPointerCancel={handlePointerUp}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onWheel={handleWheel}
        >
          {images.map((image) => (
            // oxlint-disable-next-line nextjs/no-img-element
            <img
              alt=""
              className={`max-h-full max-w-full object-contain select-none ${image.theme}`.trim()}
              draggable={false}
              height={image.height}
              key={image.src}
              src={image.src}
              style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})` }}
              width={image.width}
            />
          ))}
        </div>
        <div className="font-pixel relative flex items-center justify-center gap-2 bg-[var(--background)] pt-3 pb-[max(16px,env(safe-area-inset-bottom))] text-[14px]">
          <Button
            aria-label="Zoom out"
            disabled={view.scale <= MIN_SCALE}
            onClick={() => zoom((scale) => scale / STEP)}
            size="icon"
            variant="outline"
          >
            <MinusIcon />
          </Button>
          <output aria-live="polite" className="w-[6ch] text-center text-[var(--text-secondary)]">
            {Math.round(view.scale * 100)}%
          </output>
          <Button
            aria-label="Zoom in"
            disabled={view.scale >= MAX_SCALE}
            onClick={() => zoom((scale) => scale * STEP)}
            size="icon"
            variant="outline"
          >
            <PlusIcon />
          </Button>
          <Button disabled={view.scale === 1} onClick={reset} variant="outline">
            <RotateCcwIcon data-icon="inline-start" />
            Fit
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};
