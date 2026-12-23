"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useRef, useState } from "react";
import type { ArchEdge, CaseStudy } from "@/content/caseStudies";
import type { EdgeState, NodeState } from "./ArchFlow";

const ArchFlow = dynamic(() => import("./ArchFlow"), { ssr: false });

const ROW_H = 126; // ArchFlow's row height

/**
 * Interactive, conceptual system architecture. Wide screens get a React Flow diagram (lazy-loaded into a box whose
 * height is reserved by CSS, so nothing moves when it mounts); narrow screens get the same components as a vertical
 * stage list. Selecting a component explains what it does and why it matters; "Trace a request" walks the main flow.
 * The component buttons are the accessible control in both layouts; the diagram mirrors them.
 */
export default function CaseArchitecture({ c }: { c: CaseStudy }) {
  const { nodes, edges, trace } = c.architecture;
  const [selected, setSelected] = useState<string>(trace[0]);
  const [step, setStep] = useState<number | null>(null);
  // Until someone picks or traces, the whole architecture stands lit; the fading only answers their choice.
  const [touched, setTouched] = useState(false);
  const [wide, setWide] = useState(false);
  const [reduce, setReduce] = useState(false);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 900px)");
    const rm = window.matchMedia("(prefers-reduced-motion: reduce)");
    const on = () => {
      setWide(mq.matches);
      setReduce(rm.matches);
    };
    on();
    mq.addEventListener("change", on);
    rm.addEventListener("change", on);
    return () => {
      mq.removeEventListener("change", on);
      rm.removeEventListener("change", on);
    };
  }, []);
  useEffect(() => () => {
    if (timer.current) clearInterval(timer.current);
  }, []);

  const stopTrace = () => {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
    setStep(null);
  };
  const startTrace = () => {
    stopTrace();
    setTouched(true);
    let k = 0;
    setStep(0);
    setSelected(trace[0]);
    timer.current = setInterval(() => {
      k += 1;
      if (k >= trace.length) {
        if (timer.current) clearInterval(timer.current);
        timer.current = null;
        setStep(trace.length - 1);
        return;
      }
      setStep(k);
      setSelected(trace[k]);
    }, 1150);
  };
  const pick = (id: string) => {
    stopTrace();
    setTouched(true);
    setSelected(id);
  };

  const node = nodes.find((n) => n.id === selected)!;
  const neighbours = useMemo(() => {
    const ins = edges.filter((e) => e.to === selected).map((e) => e.from);
    const outs = edges.filter((e) => e.from === selected).map((e) => e.to);
    return { ins, outs, all: new Set([...ins, ...outs]) };
  }, [edges, selected]);
  const label = (id: string) => nodes.find((n) => n.id === id)?.label ?? id;

  const tracing = step !== null;
  const nodeState = (id: string): NodeState => {
    if (tracing) {
      const k = trace.indexOf(id);
      if (k === step) return "sel";
      if (k >= 0 && k < (step ?? 0)) return "done";
      return "dim";
    }
    if (id === selected) return "sel";
    if (!touched) return "idle";
    return neighbours.all.has(id) ? "near" : "dim";
  };
  const edgeState = (e: ArchEdge): EdgeState => {
    if (tracing) {
      const a = trace.indexOf(e.from);
      const b = trace.indexOf(e.to);
      if (a >= 0 && b === a + 1 && b <= (step ?? 0)) return "on";
      return "dim";
    }
    if (e.from === selected || e.to === selected) return "on";
    return touched ? "dim" : "idle";
  };

  const ordered = [...nodes].sort((p, q) => p.col - q.col || p.row - q.row);
  const height = (Math.max(...nodes.map((n) => n.row)) + 1) * ROW_H + 56;

  return (
    <div className="cs-arch" data-tracing={tracing || undefined}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-paper-dim max-w-[60ch]">{c.architecture.caption}</p>
        <button type="button" className="btn" onClick={tracing ? stopTrace : startTrace} aria-pressed={tracing}>
          {tracing ? "Stop trace" : "Trace a request"}
        </button>
      </div>

      {/* Wide: the diagram, a visual mirror of the component buttons below (which are the keyboard control). */}
      <div className="archf glass mt-6" style={{ height }} role="group" aria-label={`${c.company} architecture diagram; the component list below controls the same selection`}>
        {wide && <ArchFlow nodes={nodes} edges={edges} nodeState={nodeState} edgeState={edgeState} onSelect={pick} reduce={reduce} />}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <p className="t-label mb-3" id={`arch-list-${c.slug}`}>
            Components
          </p>
          <ol className="cs-steps" aria-labelledby={`arch-list-${c.slug}`}>
            {ordered.map((n) => {
              const st = nodeState(n.id);
              return (
                <li key={n.id} className={`cs-step is-${st}`}>
                  <button type="button" aria-pressed={n.id === selected} aria-controls={`cs-detail-${c.slug}`} onClick={() => pick(n.id)}>
                    <span className="cs-step-dot" aria-hidden />
                    <span className="cs-step-label">{n.label}</span>
                    <span className="cs-step-tech t-data">{n.tech.slice(0, 2).join(" · ")}</span>
                  </button>
                </li>
              );
            })}
          </ol>
        </div>
        <div className="lg:col-span-7">
          <div id={`cs-detail-${c.slug}`} className="cs-detail glass" aria-live="polite">
            <p className="t-label case-accent-text">
              {tracing ? `Trace · step ${(step ?? 0) + 1} of ${trace.length}` : "Selected component"}
            </p>
            <h3 className="t-heading mt-2">{node.label}</h3>
            <p className="mt-4">{node.does}</p>
            <p className="mt-3 text-paper-dim">
              <span className="text-paper">Why it matters: </span>
              {node.why}
            </p>
            <ul className="mt-5 flex flex-wrap gap-2" aria-label="Technologies">
              {node.tech.map((t) => (
                <li key={t} className="proj-chip t-data">
                  {t}
                </li>
              ))}
            </ul>
            {(neighbours.ins.length > 0 || neighbours.outs.length > 0) && (
              <dl className="t-data mt-5 grid gap-1 text-paper-dim">
                {neighbours.ins.length > 0 && (
                  <div>
                    <dt className="inline">Receives from: </dt>
                    <dd className="inline text-paper">{neighbours.ins.map(label).join(", ")}</dd>
                  </div>
                )}
                {neighbours.outs.length > 0 && (
                  <div>
                    <dt className="inline">Sends to: </dt>
                    <dd className="inline text-paper">{neighbours.outs.map(label).join(", ")}</dd>
                  </div>
                )}
              </dl>
            )}
          </div>
          <p className="mt-4 text-[15px] text-paper-dim">{c.architecture.foundation}</p>
        </div>
      </div>
      <p className="t-data mt-6 text-paper-dim">
        Conceptual architecture interpreted from my résumé, for illustration. Not a production blueprint; no client code,
        data or configuration.
      </p>
    </div>
  );
}
