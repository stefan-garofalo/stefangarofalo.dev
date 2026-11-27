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

// Article images carry no size in Markdown. A local PNG reports its own in
// the header (width and height at bytes 16 and 20), so the page can reserve
// its space before it loads; anything else stays unsized.
export const readImageSize = (src: string) => {
  if (!src.startsWith("/") || !src.endsWith(".png")) {
    return null;
  }
  try {
    const header = Buffer.alloc(24);
    const file = fs.openSync(path.join(process.cwd(), "public", src), "r");
    fs.readSync(file, header, 0, header.length, 0);
    fs.closeSync(file);
    if (header.toString("hex", 0, 8) !== PNG_SIGNATURE) {
      return null;
    }
    return { height: header.readUInt32BE(20), width: header.readUInt32BE(16) };
  } catch {
    return null;
  }
};
