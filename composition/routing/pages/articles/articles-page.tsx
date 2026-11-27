import type { Metadata } from "next";
import { BlogPosts } from "../../../../entities/article";
import { baseUrl, RSS_URL, SITE_NAME, X_HANDLE } from "../../site";

const blogUrl = `${baseUrl}/blog`;
const description = "Technical articles by Stefan Garofalo.";

export const articlesMetadata: Metadata = {
  alternates: {
    canonical: blogUrl,
    types: {
      "application/rss+xml": RSS_URL,
    },
  },
  description,
  openGraph: {
    description,
    locale: "en_US",
    siteName: SITE_NAME,
    title: "Technical Articles by Stefan Garofalo",
    type: "website",
    url: blogUrl,
  },
  title: "Articles",
  twitter: {
    card: "summary",
    creator: X_HANDLE,
    description,
    title: "Technical Articles by Stefan Garofalo",
  },
};

export const ArticlesPage = () => (
  <section className="frame pt-[clamp(56px,8vw,128px)] pb-[clamp(96px,12vw,200px)]">
    <h1
      className="m-0 mb-[clamp(32px,5vw,72px)] text-[clamp(48px,7vw,112px)] leading-[0.92] font-semibold tracking-[-0.045em]"
      data-dither-in=""
    >
      Articles
    </h1>
    <BlogPosts />
  </section>
);
