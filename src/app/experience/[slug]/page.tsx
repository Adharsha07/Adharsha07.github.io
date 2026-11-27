import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MotionRuntime, Nav } from "@/components/Chrome";
import { ArrowLeft, ArrowRight } from "@/components/Icons";
import LiquidGlassRuntime from "@/components/LiquidGlassRuntime";
import SphereCursor from "@/components/SphereCursor";
import CaseArchitecture from "@/components/case/CaseArchitecture";
import CaseDemo from "@/components/case/CaseDemo";
import CaseScene from "@/components/case/CaseScene";
import DemoShell from "@/components/case/demos/DemoShell";
import { caseBySlug, caseStudies, publicMetrics } from "@/content/caseStudies";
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

function Section({ n, label, children, className = "" }: { n: string; label: string; children: React.ReactNode; className?: string }) {
  const id = label.toLowerCase().replace(/[^a-z]+/g, "-");
  return (
    <section aria-labelledby={id} className={`case-section ${className}`}>
      <div className="wrap">
        <div className="flex items-center gap-4 pb-8">
          <span className="t-label">
            <span className="case-accent-text">{n}</span> · {label}
          </span>
          <span className="h-px flex-1 bg-rule" aria-hidden />
        </div>
        <h2 id={id} className="sr-only">
          {label}
        </h2>
        {children}
      </div>
    </section>
  );
}

export default async function CaseStudyPage({ params }: PageProps<"/experience/[slug]">) {
  const { slug } = await params;
  const c = caseBySlug(slug);
  if (!c) notFound();
  const i = caseStudies.indexOf(c);
  const prev = caseStudies[i - 1];
  const next = caseStudies[i + 1];
  const metrics = publicMetrics(c);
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

        {/* 3 · Executive overview */}
        <Section n="01" label="Executive overview">
          <div className="grid gap-6 md:grid-cols-12">
            {c.overview.map((p, k) => (
              <p key={k} className={k === 0 ? "t-lead md:col-span-7" : "self-end text-paper-dim md:col-span-5"}>
                {p}
              </p>
            ))}
          </div>
        </Section>

        {/* 4–5 · Business challenge and technical solution */}
        <Section n="02" label="Challenge and solution">
          <div className="grid gap-6 md:grid-cols-2">
            <article className="case-panel glass">
              <h3 className="t-heading">The business challenge</h3>
              {c.challenge.map((p) => (
                <p key={p} className="mt-4 text-paper-dim">
                  {p}
                </p>
              ))}
            </article>
            <article className="case-panel glass">
              <h3 className="t-heading">The technical solution</h3>
              {c.solution.map((p) => (
                <p key={p} className="mt-4 text-paper-dim">
                  {p}
                </p>
              ))}
            </article>
          </div>
        </Section>

        {/* 6 · Interactive system architecture */}
        <Section n="03" label="System architecture">
          <CaseArchitecture c={c} />
        </Section>

        {/* 7 · Core engineering contributions */}
        <Section n="04" label="Engineering contributions">
          <dl className="case-contrib">
            {c.contributions.map((x) => (
              <div key={x.area}>
                <dt>{x.area}</dt>
                <dd>{x.impl}</dd>
              </div>
            ))}
          </dl>
        </Section>

        {/* 8 · Technical challenges addressed */}
        <Section n="05" label="Technical challenges">
          <ul className="case-challenges">
            {c.challenges.map((x, k) => (
              <li key={x.title} className="glass">
                <span className="t-data case-accent-text">{String(k + 1).padStart(2, "0")}</span>
                <h3 className="mt-3 text-[18px] text-paper">{x.title}</h3>
                <p className="mt-2 text-[15px] text-paper-dim">{x.detail}</p>
              </li>
            ))}
          </ul>
        </Section>

        {/* 9 · Business impact (résumé metrics stay hidden until confirmed for public use) */}
        <Section n="06" label="Business impact">
          <div className="grid gap-6 md:grid-cols-12">
            <div className="md:col-span-8">
              {c.impact.text.map((p, k) => (
                <p key={k} className={k === 0 ? "t-lead" : "mt-5 text-paper-dim"}>
                  {p}
                </p>
              ))}
            </div>
            {metrics.length > 0 && (
              <ul className="grid gap-4 md:col-span-4">
                {metrics.map((m) => (
                  <li key={m.label} className="case-metric glass">
                    <span className="case-metric-value">{m.value}</span>
                    <span className="text-paper-dim">{m.label}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </Section>

        {/* 10 · Technology stack */}
        <Section n="07" label="Technology stack">
          <div className="case-stack">
            {c.stack.map((g) => (
              <div key={g.group}>
                <h3 className="t-label">{g.group}</h3>
                <ul className="mt-3 flex flex-wrap gap-2">
                  {g.items.map((t) => (
                    <li key={t} className="proj-chip t-data">
                      {t}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </Section>

        {/* 11 · Interactive technical demonstration */}
        <Section n="08" label="Interactive demonstration">
          <DemoShell title={c.demo.title} intro={c.demo.intro}>
            <CaseDemo id={c.demo.id} />
          </DemoShell>
        </Section>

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
