import { byNewest, getBlogPosts } from "../../../../entities/article";
import { baseUrl } from "../../site";

const XML_ENTITIES = {
  '"': "&quot;",
  "&": "&amp;",
  "'": "&apos;",
  "<": "&lt;",
  ">": "&gt;",
} satisfies Record<string, string>;

const escapeXml = (value: string) =>
  value.replaceAll(/[&"'<>]/gu, (character) => XML_ENTITIES[character] ?? character);

export const rssFeed = () => {
  const items = getBlogPosts()
    .toSorted(byNewest)
    .map((article) => {
      const url = `${baseUrl}/blog/${article.slug}`;
      return `<item>
          <title>${escapeXml(article.metadata.title)}</title>
          <link>${url}</link>
          <guid isPermaLink="true">${url}</guid>
          <description>${escapeXml(article.metadata.summary)}</description>
          <pubDate>${new Date(article.metadata.publishedAt).toUTCString()}</pubDate>
        </item>`;
    })
    .join("\n");

  const feed = `<?xml version="1.0" encoding="UTF-8" ?>
  <rss version="2.0">
    <channel>
        <title>Stefan Garofalo — Practical Technical Articles</title>
        <link>${baseUrl}</link>
        <description>Practical technical articles by Stefan Garofalo about software architecture, AI agents, and engineering workflows.</description>
        ${items}
    </channel>
  </rss>`;

  return new Response(feed, {
    headers: {
      "Content-Type": "application/rss+xml; charset=utf-8",
    },
  });
};
