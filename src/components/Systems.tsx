"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";

// Reserves the loaded diagram's height (measured per breakpoint) so nothing below shifts when React Flow mounts.
const Placeholder = () => <div className="sys-placeholder mt-6 border border-rule" aria-hidden />;
const AgentRun = dynamic(() => import("./AgentGraph").then((m) => m.AgentRun), { ssr: false, loading: Placeholder });
const Architecture = dynamic(() => import("./AgentGraph").then((m) => m.Architecture), { ssr: false, loading: Placeholder });

const TABS = [
  { id: "run", label: "Agent workflow" },
  { id: "arch", label: "System architecture" },
] as const;

export default function Systems() {
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("run");
  const root = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  // React Flow loads only when this section approaches the viewport.
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => e.isIntersecting && (setNear(true), io.disconnect()), { rootMargin: "600px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <div className="mt-10" ref={root}>
      <div role="tablist" aria-label="Diagram" className="flex gap-1 border-b border-rule">
        {TABS.map((t) => (
          <button
            key={t.id}
            role="tab"
            type="button"
            id={`systab-${t.id}`}
            aria-selected={tab === t.id}
            aria-controls={`syspanel-${t.id}`}
            onClick={() => setTab(t.id)}
            onKeyDown={(e) => {
              if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
                const next = tab === "run" ? "arch" : "run";
                setTab(next);
                document.getElementById(`systab-${next}`)?.focus();
              }
            }}
            tabIndex={tab === t.id ? 0 : -1}
            className={`t-label -mb-px min-h-11 border-b-2 px-3 transition-colors ${tab === t.id ? "border-signal text-paper" : "border-transparent hover:text-paper"}`}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div id={`syspanel-${tab}`} role="tabpanel" aria-labelledby={`systab-${tab}`} className="pt-6">
        {!near ? <Placeholder /> : tab === "run" ? <AgentRun /> : <Architecture />}
      </div>
    </div>
  );
}
