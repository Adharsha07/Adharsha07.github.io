import CaseArchitecture from "./CaseArchitecture";
import CaseDemo from "./CaseDemo";
import DemoShell from "./demos/DemoShell";
import type { CaseStudy } from "@/content/caseStudies";

/**
 * The body of a case study (sections 3–11): overview, challenge and solution, architecture, contributions,
 * challenges, impact, stack and the demo. Shared by the standalone page (/experience/<slug>/) and the in-place
 * expansion on the home page, so both show exactly the same content. Section ids carry the company slug so they stay
 * unique wherever the body is rendered.
 */
function Section({ slug, n, label, children, className = "" }: { slug: string; n: string; label: string; children: React.ReactNode; className?: string }) {
  const id = `${slug}-${label.toLowerCase().replace(/[^a-z]+/g, "-")}`;
  return (
    <section aria-labelledby={id} data-case-section={n} className={`case-section ${className}`}>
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

export default function CaseBody({ c }: { c: CaseStudy }) {
  return (
    <>
    {/* 3 · Executive overview */}
    <Section slug={c.slug} n="01" label="Executive overview">
      <div className="grid gap-6 md:grid-cols-12">
        {c.overview.map((p, k) => (
          <p key={k} className={k === 0 ? "t-lead md:col-span-7" : "self-end text-paper-dim md:col-span-5"}>
            {p}
          </p>
        ))}
      </div>
    </Section>

    {/* 4–5 · Business challenge and technical solution */}
    <Section slug={c.slug} n="02" label="Challenge and solution">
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
    <Section slug={c.slug} n="03" label="System architecture">
      <CaseArchitecture c={c} />
    </Section>

    {/* 7 · Core engineering contributions */}
    <Section slug={c.slug} n="04" label="Engineering contributions">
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
    <Section slug={c.slug} n="05" label="Technical challenges">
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

    {/* 9 · Business impact: described qualitatively; no percentages or metrics are published */}
    <Section slug={c.slug} n="06" label="Business impact">
      <div className="max-w-[72ch]">
        {c.impact.text.map((p, k) => (
          <p key={k} className={k === 0 ? "t-lead" : "mt-5 text-paper-dim"}>
            {p}
          </p>
        ))}
      </div>
    </Section>

    {/* 10 · Technology stack */}
    <Section slug={c.slug} n="07" label="Technology stack">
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
    <Section slug={c.slug} n="08" label="Interactive demonstration">
      <DemoShell title={c.demo.title} intro={c.demo.intro}>
        <CaseDemo id={c.demo.id} />
      </DemoShell>
    </Section>
    </>
  );
}
