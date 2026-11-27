import type { Metadata } from "next";
import { profile, resumeSkills, roles } from "@/content/profile";

export const metadata: Metadata = {
  title: "Résumé",
  description: `Résumé of ${profile.name}, AI Engineer.`,
  alternates: { canonical: "/resume/" },
};

/** Printable résumé. scripts/make-resume-pdf.mjs prints this page to public/Adharsha_Velen_Resume.pdf. */
export default function ResumePage() {
  return (
    <main className="resume mx-auto max-w-[820px] bg-white px-10 py-10 text-[#141412]">
      <header className="border-b border-[#cfc9bc] pb-4">
        <h1 className="font-display text-[34px] leading-none font-normal tracking-tight">{profile.name}</h1>
        <p className="mt-1 text-[14px] text-[#5e594f]">{profile.role}</p>
        <p className="t-data mt-3 flex flex-wrap gap-x-4 text-[11.5px] text-[#141412]">
          <a href={`mailto:${profile.email}`}>{profile.email}</a>
          <a href={profile.linkedin}>linkedin.com/in/adharsha-velen-kalyana-sundaram-1b4870434</a>
          <a href={profile.github}>github.com/Adharsha07</a>
        </p>
      </header>

      <section className="mt-5">
        <h2 className="r-h">Summary</h2>
        <p className="text-[12.5px] leading-relaxed">
          {profile.lead} Designs and ships RAG, multi-agent and LLM applications with evaluation, guardrails and
          observability, and the ML platforms, data pipelines and multi-cloud infrastructure underneath them.
        </p>
      </section>

      <section className="mt-5">
        <h2 className="r-h">Experience</h2>
        {roles.map((r) => (
          <article key={r.id} className="mt-3 break-inside-avoid">
            <div className="flex items-baseline justify-between gap-4">
              <h3 className="text-[13.5px] font-medium">
                {r.title} · {r.org}
              </h3>
              <span className="t-data shrink-0 text-[11px] text-[#5e594f]">
                {r.start} – {r.end}
              </span>
            </div>
            <p className="text-[11.5px] text-[#5e594f]">{r.place}</p>
            <ul className="mt-1.5 list-disc pl-4 text-[12px] leading-snug">
              {r.highlights.map((h) => (
                <li key={h} className="mt-0.5">
                  {h}
                </li>
              ))}
            </ul>
          </article>
        ))}
      </section>

      <section className="mt-5 break-inside-avoid">
        <h2 className="r-h">Technical skills</h2>
        <dl className="mt-1 grid grid-cols-[170px_1fr] gap-x-4 gap-y-1 text-[11.5px] leading-snug">
          {resumeSkills.map((s) => (
            <div key={s.group} className="contents">
              <dt className="font-medium">{s.group}</dt>
              <dd>{s.items}</dd>
            </div>
          ))}
        </dl>
      </section>
    </main>
  );
}
