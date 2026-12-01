// Builds the dithered article figures from articles/<dir>/assets/figures/*.js.
//
//   node articles/figures/build.mjs [article-dir ...]             HTML previews only
//   node articles/figures/build.mjs --images [article-dir ...]    also writes images
//
// Each figure becomes one self-contained HTML page (Geist fonts, kit.js and
// the figure script inlined) in the OS temp directory, for previews. With
// --images it renders each page at 4x with a headless Chromium (CHROME, or the
// Playwright headless shell in ~/.cache/ms-playwright) and encodes lossless
// WebP to public/images/<slug>/<name>.webp (night) and <name>.light.webp (day),
// where <slug> comes from the article's frontmatter. Lossless keeps the dither
// pixels exact. The article body shows the variant for the reader's theme.
// With no article dirs, every article that has figure scripts is built.

import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "../..");
const articlesDir = path.join(root, "articles");
const fonts = path.join(root, "node_modules/geist/dist/fonts");

const fontFace = (family, file, weight) => {
  const data = fs.readFileSync(path.join(fonts, file)).toString("base64");
  return `@font-face{font-family:'${family}';src:url(data:font/woff2;base64,${data}) format('woff2');font-weight:${weight};}`;
};

const css = [
  fontFace("Geist Pixel", "geist-pixel/GeistPixel-Square.woff2", 500),
  fontFace("Geist Mono", "geist-mono/GeistMono-Variable.woff2", "100 900"),
  "body{margin:0}svg{display:block;width:100%;height:auto}",
].join("\n");

const kit = fs.readFileSync(path.join(here, "kit.js"), "utf8");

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

const slugOf = (articleDir) => {
  const source = fs.readFileSync(path.join(articleDir, "article-v2.md"), "utf8");
  return /^slug:\s*(\S+)/mu.exec(source)?.[1];
};

const SCALE = 4;
const args = process.argv.slice(2);
const renderImages = args.includes("--images");
const requested = args.filter((arg) => arg !== "--images").map((arg) => path.resolve(arg));
const articles =
  requested.length > 0
    ? requested
    : fs
        .readdirSync(articlesDir)
        .map((entry) => path.join(articlesDir, entry))
        .filter((dir) => fs.existsSync(path.join(dir, "assets/figures")));

for (const articleDir of articles) {
  const sources = path.join(articleDir, "assets/figures");
  const slug = slugOf(articleDir);
  const previews = path.join(os.tmpdir(), `figures-${slug}`);
  const images = path.join(root, "public/images", slug);
  fs.mkdirSync(previews, { recursive: true });
  if (renderImages) {
    fs.mkdirSync(images, { recursive: true });
  }
  const names = fs
    .readdirSync(sources)
    .filter((file) => file.endsWith(".js"))
    .map((file) => file.replace(/\.js$/u, ""));
  for (const name of names) {
    const script = fs.readFileSync(path.join(sources, `${name}.js`), "utf8");
    const [, width, height] = /figure\((\d+),\s*(\d+)/u.exec(script) ?? [];
    for (const [theme, suffix] of [
      ["dark", ""],
      ["light", ".light"],
    ]) {
      const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${name}</title><style>${css}</style></head>
<body><script>globalThis.FIGURE_THEME = "${theme}";
${kit}
document.fonts.load("20px 'Geist Pixel'").then(() => document.fonts.load("16px 'Geist Mono'")).then(() => {
${script}
});</script></body></html>
`;
      const file = path.join(previews, `${name}${suffix}.html`);
      fs.writeFileSync(file, html);
      console.log(`html ${file}`);
      if (renderImages) {
        const png = path.join(previews, `${name}${suffix}.png`);
        execFileSync(
          findChrome(),
          [
            "--headless",
            "--no-sandbox",
            "--hide-scrollbars",
            `--force-device-scale-factor=${SCALE}`,
            `--window-size=${width},${height}`,
            "--virtual-time-budget=3000",
            `--screenshot=${png}`,
            `file://${file}`,
          ],
          { stdio: "ignore" },
        );
        const webp = path.join(images, `${name}${suffix}.webp`);
        await sharp(png).webp({ effort: 6, lossless: true }).toFile(webp);
        fs.rmSync(png);
        console.log(
          `webp ${path.relative(root, webp)} (${Math.round(fs.statSync(webp).size / 1024)} KB)`,
        );
      }
    }
  }
}
