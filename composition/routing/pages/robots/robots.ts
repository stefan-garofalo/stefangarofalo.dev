import type { MetadataRoute } from "next";
import { baseUrl } from "../../site";

export const robots = (): MetadataRoute.Robots => ({
  rules: [{ userAgent: "*" }],
  sitemap: `${baseUrl}/sitemap.xml`,
});
