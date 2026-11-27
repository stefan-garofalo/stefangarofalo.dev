import localFont from "next/font/local";

// The faces the site uses, declared from the geist package's files. Its
// geist/font/pixel entry declares all five pixel faces, and next/font preloads
// every face a module declares, so importing it preloaded four unused fonts.
// next/font reads these options at build time, so they must stay literals.

// The pixel face sets the navigation, so it is preloaded with the page.
export const GeistPixelSquare = localFont({
  adjustFontFallback: false,
  fallback: [
    "Geist Mono",
    "ui-monospace",
    "SFMono-Regular",
    "Roboto Mono",
    "Menlo",
    "Monaco",
    "Liberation Mono",
    "DejaVu Sans Mono",
    "Courier New",
    "monospace",
  ],
  src: "../../../../node_modules/geist/dist/fonts/geist-pixel/GeistPixel-Square.woff2",
  variable: "--font-geist-pixel-square",
  weight: "500",
});

// Mono sets only code blocks inside articles, below the hero, so it loads
// when a page uses it instead of competing with the first paint.
export const GeistMono = localFont({
  adjustFontFallback: false,
  fallback: [
    "ui-monospace",
    "SFMono-Regular",
    "Roboto Mono",
    "Menlo",
    "Monaco",
    "Liberation Mono",
    "DejaVu Sans Mono",
    "Courier New",
    "monospace",
  ],
  preload: false,
  src: "../../../../node_modules/geist/dist/fonts/geist-mono/GeistMono-Variable.woff2",
  variable: "--font-geist-mono",
  weight: "100 900",
});
