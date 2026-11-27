import type { MetadataRoute } from "next";
import { getBlogPosts } from "../../../../entities/article";
import { baseUrl } from "../../site";

export const sitemap = (): MetadataRoute.Sitemap => {
  const routes = ["", "/blog"].map((route) => ({ url: `${baseUrl}${route}` }));
  const articles = getBlogPosts().map((article) => ({
    lastModified: article.metadata.publishedAt,
    url: `${baseUrl}/blog/${article.slug}`,
  }));
  return [...routes, ...articles];
};
