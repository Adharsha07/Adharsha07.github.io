import type { MetadataRoute } from "next";
import { caseStudies } from "@/content/caseStudies";
import { profile } from "@/content/profile";

export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: `${profile.siteUrl}/`, changeFrequency: "monthly", priority: 1 },
    { url: `${profile.siteUrl}/resume/`, changeFrequency: "monthly", priority: 0.6 },
    ...caseStudies.map((c) => ({ url: `${profile.siteUrl}/experience/${c.slug}/`, changeFrequency: "monthly" as const, priority: 0.8 })),
  ];
}
