import "./global.css";
import type { Metadata } from "next";
import { GeistMono } from "geist/font/mono";
import { GeistPixelSquare } from "geist/font/pixel";
import { GeistSans } from "geist/font/sans";
import { Navbar } from "./components/nav";
import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import Footer from "./components/footer";
import { DitherField } from "./components/dither-field";
import { DitherReveal } from "./components/dither-reveal";
import { baseUrl } from "./sitemap";

const themeInitScript = `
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

export const metadata: Metadata = {
  metadataBase: new URL(baseUrl),
  alternates: {
    canonical: baseUrl,
    types: {
      "application/rss+xml": `${baseUrl}/rss`,
    },
  },
  authors: [
    {
      name: "Stefan Garofalo",
      url: baseUrl,
    },
  ],
  creator: "Stefan Garofalo",
  publisher: "Stefan Garofalo",
  title: {
    default: "Stefan Garofalo",
    template: "%s | Stefan Garofalo",
  },
  description:
    "Practical technical articles about software engineering and AI-assisted development.",
  openGraph: {
    title: "Stefan Garofalo",
    description:
      "Practical technical articles about software engineering and AI-assisted development.",
    url: baseUrl,
    siteName: "Stefan Garofalo",
    locale: "en_US",
    type: "website",
  },
  twitter: {
    card: "summary",
    title: "Stefan Garofalo",
    description:
      "Practical technical articles about software engineering and AI-assisted development.",
    creator: "@stefangarofalo",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`${GeistSans.variable} ${GeistMono.variable} ${GeistPixelSquare.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} id="theme-init" />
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
}
