import Link from "next/link";
import { ArrowLeft, ArrowRight } from "@/components/Icons";
import { caseStudies, type CaseSlug, type CaseStudy } from "@/content/caseStudies";
import { profile } from "@/content/profile";
import CaseBody from "./CaseBody";
import CaseScene from "./CaseScene";

/** Where a link inside a case study leads: another case study, back to Experience, or on to the projects. */
export type CaseTarget = CaseSlug | "experience" | "projects";

/**
 * One complete case study: hero (company, role, duration, industry), every section, previous/next and the footer
 * note. The standalone page (/experience/<slug>/) and the in-place expansion on the home page both render this, so
 * they always show the same case study. In place, the live particle formation stands where the page draws its
 * industry graphic, the title is an h2 inside the dialog, and links switch in place through `onGo` (they stay real
 * links, so a new tab or a copied link still opens the page).
 */
export default function CaseStudyView({ c, inPlace = false, onGo }: { c: CaseStudy; inPlace?: boolean; onGo?: (to: CaseTarget) => void }) {
  const i = caseStudies.indexOf(c);
  const prev = caseStudies[i - 1];
  const next = caseStudies[i + 1];
  const Title = inPlace ? "h2" : "h1";
  const go = (to: CaseTarget) =>
    onGo
      ? (e: React.MouseEvent<HTMLAnchorElement>) => {
          if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
          e.preventDefault();
          onGo(to);
        }
      : undefined;
  const prefetch = inPlace ? false : undefined;

  return (
    <>
      {/* 1–2 · Hero: company, designation, duration, industry */}
      <header className="case-hero">
        {!inPlace && <CaseScene scene={c.scene} a={c.palette.a} b={c.palette.b} className="case-hero-scene" />}
        <div className="wrap relative">
          <nav aria-label="Breadcrumb" className="t-data text-paper-dim">
            <Link href="/#pretraining" className="link" onClick={go("experience")} prefetch={prefetch}>
              Experience
            </Link>{" "}
            / <span aria-current="page">{c.company}</span>
          </nav>
          <p className="t-label mt-10">
            <span className="case-accent-text">{c.index}</span> / 0{caseStudies.length} · {c.company}
          </p>
          <Title id={inPlace ? "xp-title" : undefined} className="case-title mt-4">
            {c.title}
          </Title>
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
            <Link href={`/experience/${prev.slug}/`} onClick={go(prev.slug)} prefetch={prefetch} className="case-next glass" style={{ "--case-a": prev.palette.a } as React.CSSProperties}>
              <span className="t-label inline-flex items-center gap-2">
                <ArrowLeft /> Previous · {prev.index}
              </span>
              <span className="t-heading mt-3 block">{prev.company}</span>
              <span className="mt-1 block text-paper-dim">{prev.title}</span>
            </Link>
          ) : (
            <Link href="/#pretraining" onClick={go("experience")} prefetch={prefetch} className="case-next glass">
              <span className="t-label inline-flex items-center gap-2">
                <ArrowLeft /> Back
              </span>
              <span className="t-heading mt-3 block">Experience</span>
              <span className="mt-1 block text-paper-dim">All five roles</span>
            </Link>
          )}
          {next ? (
            <Link href={`/experience/${next.slug}/`} onClick={go(next.slug)} prefetch={prefetch} className="case-next glass md:text-right" style={{ "--case-a": next.palette.a } as React.CSSProperties}>
              <span className="t-label inline-flex items-center gap-2 md:justify-end">
                Next · {next.index} <ArrowRight />
              </span>
              <span className="t-heading mt-3 block">{next.company}</span>
              <span className="mt-1 block text-paper-dim">{next.title}</span>
            </Link>
          ) : (
            <Link href="/#inference" onClick={go("projects")} prefetch={prefetch} className="case-next glass md:text-right">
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
    </>
  );
}
