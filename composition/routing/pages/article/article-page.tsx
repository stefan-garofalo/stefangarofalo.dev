import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { BlogPosting, WithContext } from "schema-dts";
import { ArticleBody, formatDate, getBlogPosts } from "../../../../entities/article";
import type { Article } from "../../../../entities/article";
import { AUTHOR, baseUrl, PROFILE_LINKS, RSS_URL, SITE_NAME, X_HANDLE } from "../../site";
import { ArticleRouteHero } from "./article-hero";
import { ReadingProgress } from "./reading-progress";

interface ArticleRouteProps {
  params: Promise<{ slug: string }>;
}

const OG_IMAGE_SIZE = { height: 630, width: 1200 };

const findArticle = (slug: string) => getBlogPosts().find((article) => article.slug === slug);

const articleUrl = (article: Article) => `${baseUrl}/blog/${article.slug}`;

const imageUrl = (article: Article) =>
  new URL(
    article.metadata.image ?? `/og?title=${encodeURIComponent(article.metadata.title)}`,
    baseUrl,
  ).toString();

export const generateArticleParams = () =>
  getBlogPosts().map((article) => ({ slug: article.slug }));

export const generateArticleMetadata = async ({ params }: ArticleRouteProps): Promise<Metadata> => {
  const { slug } = await params;
  const article = findArticle(slug);
  if (!article) {
    return {};
  }
  const { author = AUTHOR, publishedAt, summary, title } = article.metadata;
  const url = articleUrl(article);
  const images = [
    {
      ...OG_IMAGE_SIZE,
      alt: `${title} article hero showing an ASCII workflow graph from start to completion`,
      url: imageUrl(article),
    },
  ];
  return {
    alternates: {
      canonical: url,
      types: {
        "application/rss+xml": RSS_URL,
      },
    },
    authors: [{ name: author, url: baseUrl }],
    description: summary,
    openGraph: {
      authors: [baseUrl],
      description: summary,
      images,
      locale: "en_US",
      publishedTime: publishedAt,
      section: "Software Engineering",
      siteName: SITE_NAME,
      title,
      type: "article",
      url,
    },
    title,
    twitter: {
      card: "summary_large_image",
      creator: X_HANDLE,
      description: summary,
      images,
      title,
    },
  };
};

const structuredData = (article: Article): WithContext<BlogPosting> => {
  const url = articleUrl(article);
  return {
    "@context": "https://schema.org",
    "@id": `${url}#article`,
    "@type": "BlogPosting",
    author: {
      "@type": "Person",
      name: article.metadata.author ?? AUTHOR,
      sameAs: PROFILE_LINKS,
      url: baseUrl,
    },
    datePublished: article.metadata.publishedAt,
    description: article.metadata.summary,
    headline: article.metadata.title,
    image: {
      "@type": "ImageObject",
      url: imageUrl(article),
    },
    inLanguage: "en",
    isAccessibleForFree: true,
    mainEntityOfPage: url,
    url,
  };
};

export const ArticlePage = async ({ params }: ArticleRouteProps) => {
  const { slug } = await params;
  const article = findArticle(slug);
  if (!article) {
    notFound();
  }
  const jsonLd = JSON.stringify(structuredData(article)).replaceAll("<", "\\u003c");

  return (
    <article className="relative">
      <ReadingProgress />
      <script
        // JSON-LD must be emitted as raw script text; "<" is escaped above.
        // oxlint-disable-next-line react/no-danger
        dangerouslySetInnerHTML={{ __html: jsonLd }}
        suppressHydrationWarning
        type="application/ld+json"
      />
      <ArticleRouteHero
        author={article.metadata.author ?? AUTHOR}
        publishedAt={article.metadata.publishedAt}
        publishedLabel={formatDate(article.metadata.publishedAt)}
        seed={article.slug}
        title={article.metadata.title}
      />
      <div className="prose relative z-20 mx-auto mt-[clamp(48px,7vw,96px)] w-full max-w-[calc(740px+2*var(--frame))] px-[var(--frame)] pb-[clamp(96px,12vw,180px)] text-[18px] leading-[1.72] max-[767px]:text-[16px]">
        <ArticleBody source={article.content} />
      </div>
    </article>
  );
};
