import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MotionRuntime, Nav } from "@/components/Chrome";
import { ArrowLeft, ArrowRight } from "@/components/Icons";
import LiquidGlassRuntime from "@/components/LiquidGlassRuntime";
import SphereCursor from "@/components/SphereCursor";
import CaseBody from "@/components/case/CaseBody";
import CaseScene from "@/components/case/CaseScene";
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
  const i = caseStudies.indexOf(c);
  const prev = caseStudies[i - 1];
  const next = caseStudies[i + 1];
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
        {/* 1–2 · Cinematic hero: company, designation, duration, industry */}
        <header className="case-hero">
          <CaseScene scene={c.scene} a={c.palette.a} b={c.palette.b} className="case-hero-scene" />
          <div className="wrap relative">
            <nav aria-label="Breadcrumb" className="t-data text-paper-dim">
              <Link href="/#embedding" className="link">
                Experience
              </Link>{" "}
              / <span aria-current="page">{c.company}</span>
            </nav>
            <p className="t-label mt-10">
              <span className="case-accent-text">{c.index}</span> / 0{caseStudies.length} · {c.company}
            </p>
            <h1 className="case-title mt-4">{c.title}</h1>
            <p className="t-lead mt-6 max-w-[52ch] text-paper-dim">{c.lead}</p>
            <dl className="case-meta glass mt-10">
              {[
                ["Company", c.company],
                ["Role", c.role],
                ["Duration", c.dates],
                ["Industry", c.industry],
                ["Focus", c.focus],
                ["Cloud", c.cloud],
              ].map(([k, v]) => (
                <div key={k}>
                  <dt className="t-label">{k}</dt>
                  <dd className="mt-1.5">{v}</dd>
                </div>
              ))}
            </dl>
          </div>
        </header>

        <CaseBody c={c} />

        {/* 12 · Previous and next case studies */}
        <nav aria-label="Case studies" className="case-section">
          <div className="wrap grid gap-4 md:grid-cols-2">
            {prev ? (
              <Link href={`/experience/${prev.slug}/`} className="case-next glass" style={{ "--case-a": prev.palette.a } as React.CSSProperties}>
                <span className="t-label inline-flex items-center gap-2">
                  <ArrowLeft /> Previous · {prev.index}
                </span>
                <span className="t-heading mt-3 block">{prev.company}</span>
                <span className="mt-1 block text-paper-dim">{prev.title}</span>
              </Link>
            ) : (
              <Link href="/#embedding" className="case-next glass">
                <span className="t-label inline-flex items-center gap-2">
                  <ArrowLeft /> Back
                </span>
                <span className="t-heading mt-3 block">Experience timeline</span>
                <span className="mt-1 block text-paper-dim">All five roles on one axis</span>
              </Link>
            )}
            {next ? (
              <Link href={`/experience/${next.slug}/`} className="case-next glass md:text-right" style={{ "--case-a": next.palette.a } as React.CSSProperties}>
                <span className="t-label inline-flex items-center gap-2 md:justify-end">
                  Next · {next.index} <ArrowRight />
                </span>
                <span className="t-heading mt-3 block">{next.company}</span>
                <span className="mt-1 block text-paper-dim">{next.title}</span>
              </Link>
            ) : (
              <Link href="/#inference" className="case-next glass md:text-right">
                <span className="t-label inline-flex items-center gap-2 md:justify-end">
                  Continue <ArrowRight />
                </span>
                <span className="t-heading mt-3 block">Personal projects</span>
                <span className="mt-1 block text-paper-dim">Six projects, built in the open</span>
              </Link>
            )}
          </div>
          <footer className="wrap t-data mt-20 flex flex-wrap justify-between gap-4 border-t border-rule pt-6 pb-12 text-paper-dim">
            <span>© 2026 {profile.name}</span>
            <span>Case studies are interpretations of my own work; diagrams are conceptual and demos use synthetic data.</span>
          </footer>
        </nav>
      </main>
    </div>
  );
}
