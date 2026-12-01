// Builds the article figures.
//
//   node build.mjs          writes one self-contained <name>.html per src/<name>.js
//   node build.mjs --png    also renders each page to public/images/<slug>/<name>.png
//
// The HTML inlines the Geist fonts, the shared kit (src/fig.js) and the figure
// script, so it opens anywhere. PNGs render at 2x with a headless Chromium
// (CHROME, or the Playwright headless shell in ~/.cache/ms-playwright).

import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const SLUG = "orchestrating-agent-threads";
const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "../../../..");
const fonts = path.join(root, "node_modules/geist/dist/fonts");
const outImages = path.join(root, "public/images", SLUG);

const fontFace = (family, file, weight) => {
  const data = fs.readFileSync(path.join(fonts, file)).toString("base64");
  return `@font-face{font-family:'${family}';src:url(data:font/woff2;base64,${data}) format('woff2');font-weight:${weight};}`;
};

const css = [
  fontFace("Geist Pixel", "geist-pixel/GeistPixel-Square.woff2", 500),
  fontFace("Geist Mono", "geist-mono/GeistMono-Variable.woff2", "100 900"),
  "body{margin:0}svg{display:block;width:100%;height:auto}",
].join("\n");

const kit = fs.readFileSync(path.join(here, "src/fig.js"), "utf8");
const names = fs
  .readdirSync(path.join(here, "src"))
  .filter((file) => file.endsWith(".js") && file !== "fig.js")
  .map((file) => file.replace(/\.js$/u, ""));

const findChrome = () => {
  if (process.env.CHROME) {
    return process.env.CHROME;
  }
  const cache = path.join(os.homedir(), ".cache/ms-playwright");
  const shell = fs
    .readdirSync(cache)
    .filter((entry) => entry.startsWith("chromium_headless_shell-"))
    .toSorted()
    .at(-1);
  return path.join(cache, shell, "chrome-headless-shell-linux64/chrome-headless-shell");
};

const renderPng = process.argv.includes("--png");
if (renderPng) {
  fs.mkdirSync(outImages, { recursive: true });
}

for (const name of names) {
  const script = fs.readFileSync(path.join(here, "src", `${name}.js`), "utf8");
  const [, width, height] = /figure\((\d+),\s*(\d+)/u.exec(script) ?? [];
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${name}</title><style>${css}</style></head>
<body><script>${kit}
document.fonts.load("20px 'Geist Pixel'").then(() => document.fonts.load("16px 'Geist Mono'")).then(() => {
${script}
});</script></body></html>
`;
  const file = path.join(here, `${name}.html`);
  fs.writeFileSync(file, html);
  console.log(`html ${path.relative(root, file)}`);
  if (renderPng) {
    const png = path.join(outImages, `${name}.png`);
    execFileSync(findChrome(), [
      "--headless",
      "--no-sandbox",
      "--hide-scrollbars",
      "--force-device-scale-factor=2",
      `--window-size=${width},${height}`,
      "--virtual-time-budget=3000",
      `--screenshot=${png}`,
      `file://${file}`,
    ], { stdio: "ignore" });
    console.log(`png  ${path.relative(root, png)}`);
  }
}
