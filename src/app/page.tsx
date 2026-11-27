import AttentionMatrix from "@/components/AttentionMatrix";
import { LayerHeader, MotionRuntime, Nav } from "@/components/Chrome";
import Lattice from "@/components/Lattice";
import SphereFallback from "@/components/SphereFallback";
import { ArrowDown, ArrowRight, ArrowUpRight, Check } from "@/components/Icons";
import RetrievalPaths from "@/components/RetrievalPaths";
import Systems from "@/components/Systems";
import Thesis from "@/components/Thesis";
import Timeline from "@/components/Timeline";
import { profile, projects, roles } from "@/content/profile";

function Tokens({ text, delay = 0 }: { text: string; delay?: number }) {
  return (
    <>
      {text.split(" ").map((w, i) => (
        <span key={i} className="tok" style={{ animationDelay: `${delay + i * 110}ms` }}>
          {w}
          {" "}
        </span>
      ))}
    </>
  );
}

export default function Home() {
  return (
    <>
      <a
        href="#main"
        className="sr-only z-50 bg-signal px-4 py-3 text-on-signal focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Skip to content
      </a>
      <MotionRuntime />
      <Lattice fallback={<SphereFallback />} />
      <Nav name={profile.name} />

      <main id="main" className="relative z-10">
        {/* L0 · input */}
        <section id="input" data-layer="0" className="flex min-h-[100svh] flex-col justify-end pt-24 pb-16 sm:pb-20">
          <div className="wrap w-full">
            <LayerHeader index={0} name="input" shape="[tokens=2]" />
            <h1 className="t-display-xl">
              <span className="sr-only">{profile.name}, {profile.role}</span>
              <span aria-hidden>
                <Tokens text="Adharsha" />
                <span className="tok italic text-paper-dim" style={{ animationDelay: "110ms" }}>
                  Velen
                </span>
                <span className="caret" />
              </span>
            </h1>
            <p className="t-lead mt-7 max-w-[36ch]">{profile.lead}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <a href="#agents" className="btn btn-primary">
                See an agent run <ArrowRight />
              </a>
              <a href={profile.resumePdf} className="btn" download>
                Download résumé <ArrowDown className="down" />
              </a>
            </div>
            <p className="t-data mt-14 flex max-w-3xl items-start gap-3 border-t border-rule pt-6 text-paper-dim">
              <span className="mt-1.5 inline-block size-1.5 shrink-0 bg-signal" aria-hidden />
              <span>
                <span className="text-paper">Now:</span> {roles[0].title}, {roles[0].org}. RAG with LangGraph, LLM
                assistants on Vertex AI and Bedrock, guardrails and evaluation.
              </span>
            </p>
          </div>
        </section>

        <Thesis />

        {/* L1 · embedding */}
        <section id="embedding" data-layer="1" className="scroll-mt-14 py-24 sm:py-32">
          <div className="wrap">
            <LayerHeader index={1} name="embedding" shape="[roles=5, years=2014–2026]" />
            <div className="grid gap-6 md:grid-cols-12">
              <h2 className="t-display-l md:col-span-7">
                Twelve years, <em className="text-paper-dim">one trajectory.</em>
              </h2>
              <p className="self-end text-paper-dim md:col-span-5 md:max-w-[52ch]">
                From hospital analytics and logistics forecasting, through public-sector data platforms, to RAG,
                multi-agent and LLM systems in financial services and healthcare. Select a role to read what it involved.
              </p>
            </div>
            <div>
              <Timeline roles={roles} />
            </div>
          </div>
        </section>

        {/* L2 · attention */}
        <section id="attention" data-layer="2" className="scroll-mt-14 py-24 sm:py-32">
          <div className="wrap">
            <LayerHeader index={2} name="attention" shape="[skills=15, roles=5]" />
            <div className="grid gap-6 md:grid-cols-12">
              <h2 className="t-display-l md:col-span-7">
                Where each skill <em className="text-paper-dim">attended.</em>
              </h2>
              <p className="self-end text-paper-dim md:col-span-5 md:max-w-[52ch]">
                A filled cell means the skill is named in that role on the résumé, nothing finer. Hover a row or a
                column to light it up; the right edge counts the roles.
              </p>
            </div>
            <div>
              <AttentionMatrix />
            </div>
          </div>
        </section>

        {/* L3 · agents */}
        <section id="agents" data-layer="3" className="scroll-mt-14 py-24 sm:py-32">
          <div className="wrap">
            <LayerHeader index={3} name="agents" shape="[nodes=8, fallbacks=2, humans=1]" />
            <div className="grid gap-6 md:grid-cols-12">
              <h2 className="t-display-l md:col-span-7">
                Agents that <em className="text-paper-dim">stop and ask.</em>
              </h2>
              <p className="self-end text-paper-dim md:col-span-5 md:max-w-[52ch]">
                The investigation workflow from the fraud intelligence platform. Run it, break retrieval or the model,
                and watch the fallbacks take over. Nothing is recorded until a person approves.
              </p>
            </div>
            <RetrievalPaths />
            <Systems />
          </div>
        </section>

        {/* L4 · inference */}
        <section id="inference" data-layer="4" className="scroll-mt-14 py-24 sm:py-32">
          <div className="wrap">
            <LayerHeader index={4} name="inference" shape={`[projects=${projects.length}]`} />
            <div className="grid gap-6 md:grid-cols-12">
              <h2 className="t-display-l md:col-span-7">
                Built in the open, <em className="text-paper-dim">limits included.</em>
              </h2>
              <p className="self-end text-paper-dim md:col-span-5 md:max-w-[52ch]">
                Personal projects, described at their real status. Each lists what is proven, what is not, and where the
                code lives.
              </p>
            </div>
            <ol className="mt-12 border-t border-rule">
              {projects.map((p) => (
                <li key={p.id} className="border-b border-rule py-10 sm:py-14">
                  <article className="grid gap-6 md:grid-cols-12" aria-labelledby={`p-${p.id}`}>
                    <div className="md:col-span-5">
                      <h3 id={`p-${p.id}`} className="t-heading">
                        {p.name}
                      </h3>
                      <p className="t-data mt-3 inline-block border border-rule px-2 py-1 text-paper-dim">{p.status}</p>
                      <div className="mt-6 flex flex-wrap gap-3">
                        {p.repo ? (
                          <a href={p.repo} className="btn" target="_blank" rel="noopener noreferrer">
                            Source on GitHub <ArrowUpRight className="up" />
                            <span className="sr-only"> (opens in a new tab)</span>
                          </a>
                        ) : (
                          <span className="t-data text-paper-dim">Repository not public yet</span>
                        )}
                        {p.id === "fraud" && (
                          <a href="#agents" className="btn">
                            Run its workflow <ArrowRight />
                          </a>
                        )}
                      </div>
                    </div>
                    <div className="md:col-span-7">
                      <p className="t-lead">{p.summary}</p>
                      <div className="mt-8 grid gap-8 sm:grid-cols-2">
                        <div>
                          <p className="t-label mb-3">How it works</p>
                          <ul className="grid gap-3 text-[15px] text-paper-dim">
                            {p.how.map((h) => (
                              <li key={h}>{h}</li>
                            ))}
                          </ul>
                        </div>
                        <div>
                          <p className="t-label mb-3">Evidence</p>
                          <ul className="grid gap-3 text-[15px]">
                            {p.evidence.map((e) => (
                              <li key={e} className="grid grid-cols-[16px_1fr] gap-2">
                                <Check className="mt-1 text-signal" />
                                {e}
                              </li>
                            ))}
                          </ul>
                          <p className="t-label mt-6 mb-2">Limits</p>
                          <p className="text-[15px] text-paper-dim">{p.limits}</p>
                        </div>
                      </div>
                      <ul className="mt-8 flex flex-wrap gap-x-4 gap-y-1" aria-label="Stack">
                        {p.stack.map((s) => (
                          <li key={s} className="t-data text-paper-dim">
                            {s}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </article>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* L5 · output */}
        <section id="output" data-layer="5" className="scroll-mt-14 pt-24 pb-12 sm:pt-32">
          <div className="wrap">
            <LayerHeader index={5} name="output" shape="[channels=3]" />
            <div>
              <h2 className="t-display-xl max-w-[12ch]">
                The pass ends <em className="text-paper-dim">here.</em>
              </h2>
              <p className="t-lead mt-8 max-w-[44ch] text-paper-dim">
                Building agentic or generative AI that has to work in production? I&apos;d like to hear about it.
              </p>
              <div className="mt-10 flex flex-wrap gap-3">
                <a href={`mailto:${profile.email}`} className="btn btn-primary">
                  {profile.email} <ArrowRight />
                </a>
                <a href={profile.linkedin} className="btn" target="_blank" rel="noopener noreferrer me">
                  LinkedIn <ArrowUpRight className="up" />
                  <span className="sr-only"> (opens in a new tab)</span>
                </a>
                <a href={profile.github} className="btn" target="_blank" rel="noopener noreferrer me">
                  GitHub <ArrowUpRight className="up" />
                  <span className="sr-only"> (opens in a new tab)</span>
                </a>
                <a href={profile.resumePdf} className="btn" download>
                  Download résumé <ArrowDown className="down" />
                </a>
              </div>
            </div>
            <footer className="t-data mt-28 flex flex-wrap justify-between gap-4 border-t border-rule pt-6 text-paper-dim">
              <span>© 2026 {profile.name}</span>
              <span>Next.js · React Three Fiber · React Flow · Lenis. No trackers.</span>
            </footer>
          </div>
        </section>
      </main>
    </>
  );
}
