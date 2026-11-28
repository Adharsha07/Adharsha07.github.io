"use client";

import { Fragment, useEffect, useRef, useState } from "react";
import DataStream from "./DataStream";

/**
 * The approach, in the owner's own words. Its opening is the page's one authored scroll moment: the statement is
 * pinned and its words light up as the visitor scrolls, the way a sequence is consumed token by token. The rest
 * follows in normal flow: three parts of the approach, then the four-beat close.
 */
const HEADLINE = "From Proof of Concept to *Production-Grade* *Intelligence.*";
const LEAD =
  "I transform AI from experimentation into enterprise intelligence, engineering systems that solve complex business challenges and deliver meaningful real-world value.";

const PARTS: [label: string, text: string][] = [
  [
    "Foundations",
    "Built on reliable data foundations, my approach combines Generative AI, Agentic AI, machine learning and cloud-native engineering to create scalable, secure and trustworthy solutions for regulated enterprise environments.",
  ],
  [
    "Lifecycle",
    "I believe intelligence is only as powerful as the engineering behind it. From robust data pipelines and intelligent orchestration to rigorous model evaluation, continuous monitoring and version-controlled deployments, I build quality and reliability into every stage of the AI lifecycle.",
  ],
  [
    "Adoption",
    "Beyond building intelligent systems, I empower teams through clear documentation, hands-on workshops and collaborative engineering practices, helping organizations confidently adopt, operate and evolve their AI capabilities.",
  ],
];

const BEATS: [lead: string, key: string][] = [
  ["Grounded in", "data."],
  ["Driven by", "intelligence."],
  ["Validated by", "evidence."],
  ["Engineered for", "trust."],
];

const words = (text: string, lead: boolean) => text.split(" ").map((w) => ({ key: w.startsWith("*"), lead, text: w.replaceAll("*", "") }));
const TITLE = words(HEADLINE, false);
const TOKENS = [...TITLE, ...words(LEAD, true)];

export default function Thesis() {
  const pin = useRef<HTMLDivElement>(null);
  const [lit, setLit] = useState(TOKENS.length);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const el = pin.current;
    if (!el) return;
    let raf = 0;
    const update = () => {
      raf = 0;
      const r = el.getBoundingClientRect();
      const span = r.height - window.innerHeight;
      const p = Math.min(1, Math.max(0, -r.top / (span * 0.85)));
      setLit(Math.round(p * TOKENS.length));
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  // Each word is unbreakable ("Production-Grade" never splits at its hyphen); lines wrap at the spaces between them.
  const token = (w: (typeof TOKENS)[number], i: number) => (
    <Fragment key={i}>
      <span className={`thesis-word ${w.key ? "key" : ""} ${w.lead ? "lead" : ""} ${i < lit ? "on" : ""}`}>{w.text}</span>{" "}
    </Fragment>
  );

  return (
    <section id="thesis" aria-labelledby="thesis-title" className="relative">
      {/* The pinned opening: the statement lights up token by token over two screens of scrolling. */}
      <div ref={pin} className="relative h-[210svh] motion-reduce:h-auto">
        <div
          className="sticky top-0 flex min-h-[100svh] items-center overflow-hidden motion-reduce:static motion-reduce:pt-32 motion-reduce:pb-16"
          style={{ "--p": (lit / TOKENS.length).toFixed(3) } as React.CSSProperties}
        >
          <DataStream />
          <div className="wrap relative w-full">
            <p className="t-label">
              <span className="text-signal">Approach</span>
            </p>
            <h2 id="thesis-title" className="t-display-l mt-6 max-w-[18ch] !leading-[1.04]">
              {TITLE.map(token)}
            </h2>
            <p className="t-lead mt-8 max-w-[46ch]">{TOKENS.slice(TITLE.length).map((w, k) => token(w, TITLE.length + k))}</p>
          </div>
        </div>
      </div>

      <div className="wrap relative pb-24 sm:pb-32">
        <ol className="thesis-parts">
          {PARTS.map(([label, text], i) => (
            <li key={label} className="thesis-rise" style={{ "--i": i } as React.CSSProperties}>
              <p className="t-label">
                <span className="text-signal">0{i + 1}</span> · {label}
              </p>
              <p className="mt-4 text-paper-dim">{text}</p>
            </li>
          ))}
        </ol>
        <p className="thesis-beats">
          {BEATS.map(([lead, key], i) => (
            <span key={key} className="thesis-beat thesis-rise" style={{ "--i": i } as React.CSSProperties}>
              {lead} <span className="text-signal">{key}</span>{" "}
            </span>
          ))}
        </p>
      </div>
    </section>
  );
}
