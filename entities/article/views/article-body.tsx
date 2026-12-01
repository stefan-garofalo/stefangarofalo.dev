import Link from "next/link";
import { MDXRemote } from "next-mdx-remote/rsc";
import { isValidElement } from "react";
import type { ComponentPropsWithoutRef as ComponentProps, ReactNode } from "react";
import remarkGfm from "remark-gfm";
import { tokenize } from "sugar-high";
import { lightVariantOf, readImageSize } from "../source";
import { CopyCodeButton } from "./copy-code-button";
import { ImageViewer } from "./image-viewer";
import type { ViewerImage } from "./image-viewer";

// sugar-high's token kinds, in its own order; each colours through --sh-<kind>.
const TOKEN_KINDS = [
  "identifier",
  "keyword",
  "string",
  "class",
  "property",
  "entity",
  "jsxliterals",
  "sign",
  "comment",
  "break",
  "space",
] as const;
const BREAK = TOKEN_KINDS.indexOf("break");

// The text of MDX children (strings and numbers), skipping nested elements.
const plainText = (children: ReactNode) =>
  [children]
    .flat(Infinity)
    .filter((child) => !isValidElement(child) && child !== null && child !== undefined)
    .filter((child) => child !== true && child !== false)
    .join("");

const slugify = (text: string) =>
  text
    .toLowerCase()
    .trim()
    .replaceAll(/\s+/gu, "-")
    .replaceAll("&", "-and-")
    .replaceAll(/[^\w-]+/gu, "")
    .replaceAll(/-{2,}/gu, "-");

const HEADING_TAGS = ["h1", "h2", "h3", "h4", "h5", "h6"] as const;

// Chapter headings (h2) dither in as they scroll into view.
const createHeading = (level: 1 | 2 | 3 | 4 | 5 | 6) => {
  const Tag = HEADING_TAGS[level - 1];
  const Heading = ({ children }: { children?: ReactNode }) => {
    const slug = slugify(plainText(children));
    return (
      <Tag data-dither-in={level === 2 ? "" : undefined} id={slug}>
        <a aria-hidden="true" className="anchor" href={`#${slug}`} tabIndex={-1}>
          #
        </a>
        {children}
      </Tag>
    );
  };
  Heading.displayName = `Heading${level}`;
  return Heading;
};

// Highlighted as React spans (the same classes and colours sugar-high's HTML
// uses), so no raw HTML is injected.
const Code = ({ children, className = "", ...props }: ComponentProps<"code">) => (
  <code className={`font-mono ${className}`.trim()} {...props}>
    {tokenize(plainText(children)).map(([kind, value], index) =>
      kind === BREAK ? (
        "\n"
      ) : (
        <span
          className={`sh__token--${TOKEN_KINDS[kind]}`}
          key={`${index}:${value}`}
          style={{ color: `var(--sh-${TOKEN_KINDS[kind]})` }}
        >
          {value}
        </span>
      ),
    )}
  </code>
);

const MarkdownLink = ({ children, href = "", ...props }: ComponentProps<"a">) => {
  if (href.startsWith("/")) {
    return (
      <Link href={href} {...props}>
        {children}
      </Link>
    );
  }
  if (href.startsWith("#")) {
    return (
      <a href={href} {...props}>
        {children}
      </a>
    );
  }
  return (
    <a href={href} rel="noopener noreferrer" target="_blank" {...props}>
      {children}
    </a>
  );
};

const MarkdownTable = ({ className = "", ...props }: ComponentProps<"table">) => (
  <div className="my-8 w-full overflow-x-auto">
    <table
      className={`w-full min-w-[680px] border-collapse text-left text-sm leading-6 ${className}`.trim()}
      {...props}
    />
  </div>
);

const MarkdownPre = ({ children, className = "", ...props }: ComponentProps<"pre">) => (
  <div className="group relative my-6">
    <pre
      className={`!my-0 !pt-12 overflow-x-auto bg-[var(--surface)] p-4 font-mono text-sm leading-6 ${className}`.trim()}
      {...props}
    >
      {children}
    </pre>
    <CopyCodeButton />
  </div>
);

// Images sit below the hero, so they load lazily; lazy images are also left
// out of the preloads a prefetch of this page would otherwise start. A figure
// with a day variant renders both, and the theme hides the one that does not
// match (a hidden lazy image is never fetched). A click opens the viewer.
const MarkdownImage = ({ alt = "", src }: ComponentProps<"img">) => {
  const source = String(src ?? "");
  const light = lightVariantOf(source);
  const images: ViewerImage[] = light
    ? [
        { src: source, theme: "theme-only-dark", ...readImageSize(source) },
        { src: light, theme: "theme-only-light", ...readImageSize(light) },
      ]
    : [{ src: source, theme: "", ...readImageSize(source) }];
  return <ImageViewer alt={alt} images={images} />;
};

const components = {
  a: MarkdownLink,
  blockquote: (props: ComponentProps<"blockquote">) => (
    <blockquote
      className="my-8 border-l-[6px] border-[var(--text-primary)] pl-5 text-[var(--text-primary)]"
      {...props}
    />
  ),
  code: Code,
  h1: createHeading(1),
  h2: createHeading(2),
  h3: createHeading(3),
  h4: createHeading(4),
  h5: createHeading(5),
  h6: createHeading(6),
  hr: (props: ComponentProps<"hr">) => (
    <hr className="dither-rule my-12 h-[9px] border-0" {...props} />
  ),
  img: MarkdownImage,
  ol: (props: ComponentProps<"ol">) => (
    <ol className="my-6 list-decimal space-y-2 pl-6" {...props} />
  ),
  pre: MarkdownPre,
  table: MarkdownTable,
  tbody: (props: ComponentProps<"tbody">) => (
    <tbody className="divide-y divide-[var(--surface-strong)]" {...props} />
  ),
  td: (props: ComponentProps<"td">) => (
    <td className="px-4 py-3 text-[var(--text-secondary)] first:pl-0" {...props} />
  ),
  th: (props: ComponentProps<"th">) => (
    <th className="px-4 py-3 font-semibold text-[var(--text-primary)] first:pl-0" {...props} />
  ),
  thead: (props: ComponentProps<"thead">) => (
    <thead className="border-b-2 border-[var(--text-primary)]" {...props} />
  ),
  tr: (props: ComponentProps<"tr">) => <tr className="align-top" {...props} />,
  ul: (props: ComponentProps<"ul">) => <ul className="my-6 list-disc space-y-2 pl-6" {...props} />,
};

export const ArticleBody = ({ source }: { source: string }) => (
  <MDXRemote
    components={components}
    options={{ mdxOptions: { remarkPlugins: [remarkGfm] } }}
    source={source}
  />
);
