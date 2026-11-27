import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { GeistMono } from "geist/font/mono";
import { GeistPixelSquare } from "geist/font/pixel";
import { GeistSans } from "geist/font/sans";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { DitherField, DitherReveal } from "../../../../modules/dither";
import { AUTHOR, baseUrl, RSS_URL, SITE_DESCRIPTION, SITE_NAME, X_HANDLE } from "../../site";
import { Footer } from "./footer";
import { Navbar } from "./nav";

// Runs before first paint: picks the stored theme (night by default) and marks
// that script runs, so entrance masks apply only when something can lift them.
const THEME_INIT_SCRIPT = `
  (() => {
    let theme
    try {
      const stored = localStorage.getItem('theme')
      if (stored === 'dark' || stored === 'light') theme = stored
    } catch {}
    if (!theme) theme = 'dark'
    const root = document.documentElement
    root.dataset.theme = theme
    root.style.colorScheme = theme
    root.classList.add('js')
    setTimeout(() => {
      if (!root.classList.contains('dither-observing')) {
        root.classList.add('dither-fallback')
      }
    }, 2500)
  })()
`;

export const siteMetadata: Metadata = {
  alternates: {
    canonical: baseUrl,
    types: {
      "application/rss+xml": RSS_URL,
    },
  },
  authors: [{ name: AUTHOR, url: baseUrl }],
  creator: AUTHOR,
  description: SITE_DESCRIPTION,
  metadataBase: new URL(baseUrl),
  openGraph: {
    description: SITE_DESCRIPTION,
    locale: "en_US",
    siteName: SITE_NAME,
    title: SITE_NAME,
    type: "website",
    url: baseUrl,
  },
  publisher: AUTHOR,
  robots: {
    follow: true,
    googleBot: {
      follow: true,
      index: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
    index: true,
  },
  title: {
    default: SITE_NAME,
    template: `%s | ${SITE_NAME}`,
  },
  twitter: {
    card: "summary",
    creator: X_HANDLE,
    description: SITE_DESCRIPTION,
    title: SITE_NAME,
  },
};

export const SiteLayout = ({ children }: { children: ReactNode }) => (
  <html
    className={`${GeistSans.variable} ${GeistMono.variable} ${GeistPixelSquare.variable}`}
    lang="en"
    suppressHydrationWarning
  >
    {/* App Router root layouts render <head> directly; next/head is Pages Router only. */}
    {/* oxlint-disable-next-line nextjs/no-head-element */}
    <head>
      <script
        // An inline script is the only way to set the theme before first paint.
        // oxlint-disable-next-line react/no-danger
        dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }}
        id="theme-init"
      />
    </head>
    <body>
      <DitherField />
      <Navbar />
      <main className="flex min-h-[calc(100lvh-var(--nav-height))] flex-col">{children}</main>
      <Footer />
      <DitherReveal />
      <Analytics />
      <SpeedInsights />
    </body>
  </html>
);
