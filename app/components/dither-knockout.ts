// Text knockout for the dithered scenes. Every element marked data-knockout
// that overlaps a scene is drawn into a glyph mask at the scene's pixel size,
// and a distance field is computed from it. The scenes read the field to thin
// their dither near the words and to carve a crisp halo around each letter,
// so the artwork flows right up to the letterforms instead of sitting behind
// a box. data-knockout="box" knocks out the element's whole rectangle.

export const KNOCKOUT_RADIUS = 40;

const COVERAGE_THRESHOLD = 70;

const pixelValue = (value: string, cssCell: number) => {
  const number = Number(value.replace("px", ""));
  return Number.isFinite(number) ? number / cssCell : 0;
};

const fontFor = (styles: CSSStyleDeclaration, cssCell: number) =>
  `${styles.fontStyle} ${styles.fontWeight} ${pixelValue(styles.fontSize, cssCell)}px ${styles.fontFamily}`;

interface Frame {
  cssCell: number;
  left: number;
  top: number;
}

const drawWords = (context: CanvasRenderingContext2D, node: Text, frame: Frame) => {
  const parent = node.parentElement;
  const text = node.textContent ?? "";
  if (!parent || parent.closest(".sr-only") || text.trim() === "") {
    return;
  }
  const styles = getComputedStyle(parent);
  context.font = fontFor(styles, frame.cssCell);
  if ("letterSpacing" in context) {
    context.letterSpacing =
      styles.letterSpacing === "normal"
        ? "0px"
        : `${pixelValue(styles.letterSpacing, frame.cssCell)}px`;
  }
  const range = document.createRange();
  const words = /\S+/gu;
  for (const match of text.matchAll(words)) {
    const start = match.index ?? 0;
    range.setStart(node, start);
    range.setEnd(node, start + match[0].length);
    const [rect] = range.getClientRects();
    if (rect && rect.width >= 2) {
      context.fillText(
        match[0],
        (rect.left - frame.left) / frame.cssCell,
        (rect.top + rect.height / 2 - frame.top) / frame.cssCell,
      );
    }
  }
};

const drawElement = (context: CanvasRenderingContext2D, element: HTMLElement, frame: Frame) => {
  if (element.dataset.knockout === "box") {
    const rect = element.getBoundingClientRect();
    context.fillRect(
      (rect.left - frame.left) / frame.cssCell,
      (rect.top - frame.top) / frame.cssCell,
      rect.width / frame.cssCell,
      rect.height / frame.cssCell,
    );
    return;
  }
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (node instanceof Text) {
      drawWords(context, node, frame);
    }
  }
};

// Two-pass chamfer distance (1 and √2 steps), capped at the field radius.
const chamfer = (inside: Uint8Array, columns: number, rows: number) => {
  const distance = new Float32Array(columns * rows);
  for (const [index, filled] of inside.entries()) {
    distance[index] = filled ? 0 : KNOCKOUT_RADIUS;
  }
  const relax = (index: number, neighbour: number, step: number) => {
    const candidate = distance[neighbour] + step;
    if (candidate < distance[index]) {
      distance[index] = candidate;
    }
  };
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const index = row * columns + column;
      if (column > 0) {
        relax(index, index - 1, 1);
      }
      if (row > 0) {
        relax(index, index - columns, 1);
        if (column > 0) {
          relax(index, index - columns - 1, Math.SQRT2);
        }
        if (column < columns - 1) {
          relax(index, index - columns + 1, Math.SQRT2);
        }
      }
    }
  }
  for (let row = rows - 1; row >= 0; row -= 1) {
    for (let column = columns - 1; column >= 0; column -= 1) {
      const index = row * columns + column;
      if (column < columns - 1) {
        relax(index, index + 1, 1);
      }
      if (row < rows - 1) {
        relax(index, index + columns, 1);
        if (column < columns - 1) {
          relax(index, index + columns + 1, Math.SQRT2);
        }
        if (column > 0) {
          relax(index, index + columns - 1, Math.SQRT2);
        }
      }
    }
  }
  return distance;
};

// Distance in scene pixels from every cell to the nearest knocked-out glyph.
export const buildKnockoutField = (
  container: HTMLElement,
  columns: number,
  rows: number,
  cssCell: number,
) => {
  const bounds = container.getBoundingClientRect();
  const canvas = document.createElement("canvas");
  canvas.width = columns;
  canvas.height = rows;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  const inside = new Uint8Array(columns * rows);
  if (!context) {
    return chamfer(inside, columns, rows);
  }
  context.fillStyle = "#fff";
  context.textBaseline = "middle";
  for (const element of document.querySelectorAll<HTMLElement>("[data-knockout]")) {
    // Pinned elements (the sticky nav) are placed where they sit over the
    // scene at the top of the page, however far the page has scrolled.
    const shift = element.closest("[data-knockout-pinned]") ? window.scrollY : 0;
    const rect = element.getBoundingClientRect();
    const overlaps =
      rect.right > bounds.left &&
      rect.left < bounds.right &&
      rect.bottom - shift > bounds.top &&
      rect.top - shift < bounds.bottom;
    if (overlaps && rect.width > 0) {
      drawElement(context, element, { cssCell, left: bounds.left, top: bounds.top + shift });
    }
  }
  const pixels = context.getImageData(0, 0, columns, rows).data;
  for (let index = 0; index < inside.length; index += 1) {
    inside[index] = pixels[index * 4 + 3] > COVERAGE_THRESHOLD ? 1 : 0;
  }
  return chamfer(inside, columns, rows);
};

// Only events that can move or reveal knocked-out text warrant a rebuild:
// transform transitions and the dither entrance, not colour changes.
export const isKnockoutSettle = (event: Event) => {
  if (!(event.target instanceof Element) || !event.target.closest("[data-knockout]")) {
    return false;
  }
  if (event instanceof TransitionEvent) {
    return event.propertyName === "transform";
  }
  return event instanceof AnimationEvent && event.animationName === "dither-appear";
};

// The same field as bytes (0 = on a glyph, 255 = at or beyond the radius),
// ready to upload as a texture.
export const knockoutBytes = (distance: Float32Array) =>
  Uint8Array.from(distance, (value) => Math.round((value / KNOCKOUT_RADIUS) * 255));
