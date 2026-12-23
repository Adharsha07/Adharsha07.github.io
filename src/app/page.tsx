import Expertise from "@/components/Expertise";
import { LayerHeader, MotionRuntime, Nav } from "@/components/Chrome";
import Lattice from "@/components/Lattice";
import ProjectList from "@/components/ProjectList";
import LiquidGlassRuntime from "@/components/LiquidGlassRuntime";
import NameCard from "@/components/NameCard";
import OutputLayer from "@/components/OutputLayer";
import SphereCursor from "@/components/SphereCursor";
import SphereFallback from "@/components/SphereFallback";
import { ArrowDown, ArrowRight, ArrowUpRight } from "@/components/Icons";
import RetrievalPaths from "@/components/RetrievalPaths";
import Systems from "@/components/Systems";
import Thesis from "@/components/Thesis";
import ExperienceUniverse from "@/components/experience/ExperienceUniverse";
import { profile, projects, roles } from "@/content/profile";
import type { FormId } from "@/lib/particleForms";

/** Each project gets its own particle form (lib/particleForms.ts); the shape echoes what the project does. */
const projectForms: Record<string, FormId> = {
  healthintel: "pulse-ring",
  fraud: "anomaly-graph",
  sentinel: "radar",
  support: "wave-field",
  northstar: "north-star",
  shopping: "lattice",
};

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
      <SphereCursor />
      <LiquidGlassRuntime />
      <Lattice fallback={<SphereFallback />} />
      <Nav name={profile.name} />

      <main id="main" className="relative z-10">
        {/* L0 · input. On landing the sphere ignites first (globals.css), then the name card and its neurons arrive
            out of it (NameCard), then the text. */}
        <section id="input" data-layer="0" className="flex min-h-[100svh] flex-col justify-end overflow-x-clip pt-20 pb-12 sm:pb-14">
          <div className="wrap w-full">
            <div className="emerge" style={{ animationDelay: "520ms" }}>
              <LayerHeader index={0} name="input" shape="[tokens=2]" />
            </div>
            <NameCard>
              <h1 className="t-display-xl">
                <span className="sr-only">{profile.name}, {profile.role}</span>
                <span aria-hidden>
                  <Tokens text="Adharsha" delay={720} />
                  <span className="tok hero-last italic text-paper-dim" style={{ animationDelay: "830ms" }}>
                    Velen
                  </span>
                </span>
              </h1>
              <p className="t-lead emerge mt-6 max-w-[36ch]" style={{ animationDelay: "1000ms" }}>
                {profile.lead}
              </p>
            </NameCard>
            <div className="emerge mt-7 flex flex-wrap gap-3" style={{ animationDelay: "1160ms" }}>
              <a href="#agents" className="btn btn-primary">
                See an agent run <ArrowRight />
              </a>
              <a href={profile.resumePdf} className="btn" download>
                Download Resume <ArrowDown className="down" />
              </a>
            </div>
            <p className="t-data emerge mt-10 flex max-w-3xl items-start gap-3 border-t border-rule pt-6 text-paper-dim" style={{ animationDelay: "1300ms" }}>
              <span className="mt-1.5 inline-block size-1.5 shrink-0 bg-signal" aria-hidden />
              <span>
                <span className="text-paper">Now:</span> {roles[0].title}, {roles[0].org}. RAG with LangGraph, LLM
                assistants on Vertex AI and Bedrock, guardrails and evaluation.
              </span>
            </p>
          </div>
        </section>

        <Thesis />

        {/* L1 · pretraining: twelve years of work are what the rest of the pass runs on */}
        <section id="pretraining" data-layer="1" className="scroll-mt-14 overflow-x-clip py-24 sm:py-32">
          {/* The section's earlier address, so links to /#embedding still land here. */}
          <span id="embedding" className="block scroll-mt-14" aria-hidden="true" />
          <div className="wrap">
            <LayerHeader index={1} name="pretraining" shape="[case_studies=5, years=2014–2026]" />
            <div className="grid gap-6 md:grid-cols-12">
              <h2 className="t-display-l md:col-span-7">
                Twelve years, <em className="text-paper-dim">one trajectory.</em>
              </h2>
              <p className="self-end text-paper-dim md:col-span-5 md:max-w-[52ch]">
                From hospital analytics and logistics forecasting, through public-sector data platforms, to RAG,
                multi-agent and LLM systems in financial services and healthcare. Open an experience: the network
                re-forms into the system behind it.
              </p>
            </div>
            <ExperienceUniverse />
          </div>
        </section>

        {/* L2 · attention */}
        <section id="attention" data-layer="2" className="scroll-mt-14 py-24 sm:py-32">
          <div className="wrap">
            <LayerHeader index={2} name="attention" shape="[skills=15, roles=5, years=2014–2026]" />
            <div className="grid gap-6 md:grid-cols-12">
              <h2 className="t-display-l md:col-span-7">
                Where the skills <em className="text-paper-dim">came from.</em>
              </h2>
              <p className="self-end text-paper-dim md:col-span-5 md:max-w-[52ch]">
                Every line is one fact from the resume: a role that names a skill. Trace a role to see what it
                used, or a skill to see where it came from. Timeline and Table show the same facts.
              </p>
            </div>
            <Expertise />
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
        <section id="inference" data-layer="4" className="scroll-mt-14 overflow-x-clip py-24 sm:py-32">
          <div className="wrap">
            <LayerHeader index={4} name="inference" shape={`[projects=${projects.length}]`} />
            <div className="grid gap-6 md:grid-cols-12">
              <h2 className="t-display-l md:col-span-7">
                Built in the open, <em className="text-paper-dim">limits included.</em>
              </h2>
              <p className="self-end text-paper-dim md:col-span-5 md:max-w-[52ch]">
                Personal projects, described at their real status. Open one to see its dashboard, what is proven, what is
                not, and where the code lives.
              </p>
            </div>
            <ProjectList projects={projects} forms={projectForms} />
          </div>
        </section>

        {/* L5 · output */}
        <section id="output" data-layer="5" className="scroll-mt-14 pt-24 pb-12 sm:pt-32">
          <div className="wrap">
            <LayerHeader index={5} name="output" shape="[channels=3]" />
            <div className="lg:grid lg:grid-cols-12 lg:items-center lg:gap-10">
              <div className="lg:col-span-7">
              <h2 className="t-display-xl max-w-[12ch]">
                The pass ends <em className="text-paper-dim">here.</em>
              </h2>
              <p className="t-lead mt-8 max-w-[44ch] text-paper-dim">
                Building agentic or generative AI that has to work in production? I&apos;d like to hear about it.
              </p>
              <div className="mt-10 flex flex-wrap gap-3">
                <a href={`mailto:${profile.email}`} className="btn btn-primary" data-ch="email">
                  {profile.email} <ArrowRight />
                </a>
                <a href={profile.linkedin} className="btn" target="_blank" rel="noopener noreferrer me" data-ch="linkedin">
                  LinkedIn <ArrowUpRight className="up" />
                  <span className="sr-only"> (opens in a new tab)</span>
                </a>
                <a href={profile.github} className="btn" target="_blank" rel="noopener noreferrer me" data-ch="github">
                  GitHub <ArrowUpRight className="up" />
                  <span className="sr-only"> (opens in a new tab)</span>
                </a>
                <a href={profile.resumePdf} className="btn" download>
                  Download Resume <ArrowDown className="down" />
                </a>
              </div>
              </div>
              <div className="mt-14 hidden max-w-[520px] md:block lg:col-span-5 lg:mt-0 lg:max-w-none">
                <OutputLayer />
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
