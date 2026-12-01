import fs from "node:fs";
import path from "node:path";

// Every article lives in exactly one file, articles/<dir>/article-v2.md, with
// its metadata in the frontmatter (see .agents/rules/site/canonical-article-source.md).

export interface ArticleMetadata {
  author?: string;
  image?: string;
  publishedAt: string;
  slug: string;
  summary: string;
  title: string;
}

export interface Article {
  content: string;
  metadata: ArticleMetadata;
  slug: string;
}

const ARTICLES_DIRECTORY = path.join(process.cwd(), "articles");
const ARTICLE_FILE = "article-v2.md";
const FRONTMATTER = /---\s*(?<block>[\s\S]*?)\s*---/u;
const QUOTED = /^['"](?<inner>.*)['"]$/u;

const parseArticle = (source: string): Article => {
  const block = FRONTMATTER.exec(source)?.groups?.block ?? "";
  const fields = new Map<string, string>();
  for (const line of block.trim().split("\n")) {
    const [key, ...rest] = line.split(": ");
    const raw = rest.join(": ").trim();
    fields.set(key.trim(), QUOTED.exec(raw)?.groups?.inner ?? raw);
  }
  const metadata: ArticleMetadata = {
    author: fields.get("author"),
    image: fields.get("image"),
    publishedAt: fields.get("publishedAt") ?? "",
    slug: fields.get("slug") ?? "",
    summary: fields.get("summary") ?? "",
    title: fields.get("title") ?? "",
  };
  return {
    content: source.replace(FRONTMATTER, "").trim(),
    metadata,
    slug: metadata.slug,
  };
};

const articleFiles = () => {
  if (!fs.existsSync(ARTICLES_DIRECTORY)) {
    return [];
  }
  return fs
    .readdirSync(ARTICLES_DIRECTORY, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => path.join(ARTICLES_DIRECTORY, entry.name, ARTICLE_FILE))
    .filter((file) => fs.existsSync(file));
};

export const getBlogPosts = (): Article[] =>
  articleFiles().map((file) => parseArticle(fs.readFileSync(file, "utf-8")));

export const byNewest = (a: Article, b: Article) =>
  new Date(b.metadata.publishedAt).getTime() - new Date(a.metadata.publishedAt).getTime();

const relativeAge = (target: Date) => {
  const now = new Date();
  const years = now.getFullYear() - target.getFullYear();
  const months = now.getMonth() - target.getMonth();
  const days = now.getDate() - target.getDate();
  if (years > 0) {
    return `${years}y ago`;
  }
  if (months > 0) {
    return `${months}mo ago`;
  }
  if (days > 0) {
    return `${days}d ago`;
  }
  return "Today";
};

export const formatDate = (date: string, includeRelative = false) => {
  const target = new Date(date.includes("T") ? date : `${date}T00:00:00`);
  const fullDate = target.toLocaleString("en-us", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  return includeRelative ? `${fullDate} (${relativeAge(target)})` : fullDate;
};

const PNG_SIGNATURE = "89504e470d0a1a0a";
const IMAGE_EXTENSION = /\.(?<extension>png|webp)$/u;
const LOSSLESS_DIMENSION = 16_384;

// A WebP file is a RIFF container; the first chunk carries the size: VP8X
// (extended) as two 24-bit fields, VP8L (lossless) as two 14-bit fields packed
// after a signature byte, VP8 (lossy) as two 14-bit fields in its frame header.
const readWebpSize = (header: Buffer) => {
  if (header.toString("ascii", 0, 4) !== "RIFF" || header.toString("ascii", 8, 12) !== "WEBP") {
    return null;
  }
  const chunk = header.toString("ascii", 12, 16);
  if (chunk === "VP8X") {
    return { height: header.readUIntLE(27, 3) + 1, width: header.readUIntLE(24, 3) + 1 };
  }
  if (chunk === "VP8L") {
    const bits = header.readUInt32LE(21);
    return {
      height: (Math.floor(bits / LOSSLESS_DIMENSION) % LOSSLESS_DIMENSION) + 1,
      width: (bits % LOSSLESS_DIMENSION) + 1,
    };
  }
  if (chunk === "VP8 ") {
    return {
      height: header.readUInt16LE(28) % LOSSLESS_DIMENSION,
      width: header.readUInt16LE(26) % LOSSLESS_DIMENSION,
    };
  }
  return null;
};

// Article images carry no size in Markdown. A local PNG or WebP reports its
// own in the header, so the page can reserve its space before it loads;
// anything else stays unsized.
export const readImageSize = (src: string) => {
  if (!src.startsWith("/") || !IMAGE_EXTENSION.test(src)) {
    return null;
  }
  try {
    const header = Buffer.alloc(30);
    const file = fs.openSync(path.join(process.cwd(), "public", src), "r");
    fs.readSync(file, header, 0, header.length, 0);
    fs.closeSync(file);
    if (header.toString("hex", 0, 8) === PNG_SIGNATURE) {
      return { height: header.readUInt32BE(20), width: header.readUInt32BE(16) };
    }
    return readWebpSize(header);
  } catch {
    return null;
  }
};

// A figure may ship a day variant beside it: name.webp and name.light.webp.
export const lightVariantOf = (src: string) => {
  const extension = IMAGE_EXTENSION.exec(src)?.groups?.extension;
  if (!src.startsWith("/") || !extension) {
    return null;
  }
  const light = src.replace(IMAGE_EXTENSION, `.light.${extension}`);
  return fs.existsSync(path.join(process.cwd(), "public", light)) ? light : null;
};
