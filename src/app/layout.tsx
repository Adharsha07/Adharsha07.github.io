import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono, Newsreader } from "next/font/google";
import { profile } from "@/content/profile";
import "./globals.css";

const geist = Geist({ variable: "--font-geist", subsets: ["latin"], display: "swap" });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"], display: "swap" });
const newsreader = Newsreader({
  variable: "--font-newsreader",
  subsets: ["latin"],
  style: ["normal", "italic"],
  axes: ["opsz"],
  display: "swap",
});

const description =
  "AI engineer with 12+ years building agentic AI, RAG and LLM systems, ML platforms and cloud data infrastructure across healthcare, finance, public sector and logistics.";

export const metadata: Metadata = {
  metadataBase: new URL(profile.siteUrl),
  title: { default: `${profile.name} · AI Engineer`, template: `%s · ${profile.name}` },
  description,
  keywords: ["AI engineer", "Agentic AI", "Generative AI", "RAG", "LLM engineering", "LangGraph", "MLOps", "Adharsha Velen"],
  authors: [{ name: profile.name, url: profile.linkedin }],
  alternates: { canonical: "/" },
  openGraph: {
    type: "profile",
    title: `${profile.name} · AI Engineer`,
    description,
    url: "/",
    siteName: profile.name,
  },
  twitter: { card: "summary_large_image", title: `${profile.name} · AI Engineer`, description },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#050a18" },
    { media: "(prefers-color-scheme: light)", color: "#050a18" },
  ],
  width: "device-width",
  initialScale: 1,
};

// Runs before paint: restores the saved theme and marks JS as available.
const bootScript = `(function(){var d=document.documentElement;d.classList.remove('no-js');try{var t=localStorage.getItem('theme');if(t==='light'||t==='dark')d.dataset.theme=t;}catch(e){}})();`;

const personJsonLd = {
  "@context": "https://schema.org",
  "@type": "Person",
  name: profile.name,
  jobTitle: profile.role,
  url: profile.siteUrl,
  sameAs: [profile.linkedin, profile.github],
  knowsAbout: ["Agentic AI", "Generative AI", "Retrieval-augmented generation", "LLM engineering", "MLOps", "Cloud architecture"],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      data-theme="dark"
      className={`no-js ${geist.variable} ${geistMono.variable} ${newsreader.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: bootScript }} />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(personJsonLd) }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
