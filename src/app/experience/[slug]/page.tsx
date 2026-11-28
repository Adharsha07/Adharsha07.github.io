import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MotionRuntime, Nav } from "@/components/Chrome";
import LiquidGlassRuntime from "@/components/LiquidGlassRuntime";
import SphereCursor from "@/components/SphereCursor";
import CaseStudyView from "@/components/case/CaseStudyView";
import { caseBySlug, caseStudies } from "@/content/caseStudies";
import { profile } from "@/content/profile";

export const dynamicParams = false;

export function generateStaticParams() {
  return caseStudies.map((c) => ({ slug: c.slug }));
}

export async function generateMetadata({ params }: PageProps<"/experience/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const c = caseBySlug(slug);
  if (!c) return {};
  return {
    title: `${c.company}: ${c.title} · ${profile.name}`,
    description: c.lead,
    alternates: { canonical: `/experience/${c.slug}/` },
  };
}

export default async function CaseStudyPage({ params }: PageProps<"/experience/[slug]">) {
  const { slug } = await params;
  const c = caseBySlug(slug);
  if (!c) notFound();
  const style = { "--case-a": c.palette.a, "--case-b": c.palette.b } as React.CSSProperties;

  return (
    <div className={`case case-${c.slug}`} style={style}>
      <a href="#main" className="sr-only z-50 bg-signal px-4 py-3 text-on-signal focus:not-sr-only focus:fixed focus:top-3 focus:left-3">
        Skip to content
      </a>
      <MotionRuntime />
      <SphereCursor />
      <LiquidGlassRuntime />
      <Nav name={profile.name} context={`Case study ${c.index} · ${c.company}`} />

      <main id="main" className="relative z-10">
        <CaseStudyView c={c} />
      </main>
    </div>
  );
}
