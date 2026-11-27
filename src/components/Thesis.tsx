"use client";

import { useEffect, useRef, useState } from "react";
import DataStream from "./DataStream";

/**
 * The page's one authored scroll moment: a pinned statement whose words light up as the visitor scrolls,
 * the way a sequence is consumed token by token. Every claim traces to the resume summary
 * (RAG over enterprise knowledge, tool calling with guardrails, evaluation before release, human review workflows).
 */
const TEXT =
  "I build AI systems that retrieve from *approved* *knowledge,* call tools inside *guardrails,* *measure* *themselves* before release, and stop for *a* *person* when it matters.";

const WORDS = TEXT.split(" ").map((w) => ({ key: w.startsWith("*"), text: w.replaceAll("*", "") }));

export default function Thesis() {
  const section = useRef<HTMLElement>(null);
  const [lit, setLit] = useState(WORDS.length);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const el = section.current;
    if (!el) return;
    let raf = 0;
    const update = () => {
      raf = 0;
      const r = el.getBoundingClientRect();
      const span = r.height - window.innerHeight;
      const p = Math.min(1, Math.max(0, -r.top / (span * 0.85)));
      setLit(Math.round(p * WORDS.length));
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

  return (
    <section ref={section} id="thesis" aria-label="Approach" className="relative h-[240svh] motion-reduce:h-auto">
      <div
        className="sticky top-0 flex min-h-[100svh] items-center overflow-hidden motion-reduce:static motion-reduce:py-32"
        style={{ "--p": (lit / WORDS.length).toFixed(3) } as React.CSSProperties}
      >
        <DataStream />
        <div className="wrap relative w-full">
          <p className="t-display-l max-w-[18ch] !leading-[1.08]">
            {WORDS.map((w, i) => (
              <span key={i} className={`thesis-word ${w.key ? "key" : ""} ${i < lit ? "on" : ""}`}>
                {w.text}{" "}
              </span>
            ))}
          </p>
        </div>
      </div>
    </section>
  );
}
