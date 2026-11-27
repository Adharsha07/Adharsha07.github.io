"use client";

import "@xyflow/react/dist/style.css";
import { BaseEdge, getBezierPath, Handle, Position, ReactFlow, type Edge, type EdgeProps, type Node, type NodeProps } from "@xyflow/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { archEdges, archNodes, runEdges, runNodes } from "@/content/systems";

type NodeState = "idle" | "active" | "done" | "waiting" | "skipped" | "error";
type FlowData = { label: string; detail: string; kind?: string; state: NodeState; vertical: boolean; selected?: boolean };

const stateStyle: Record<NodeState, { border: string; label: string; badge?: string }> = {
  idle: { border: "var(--rule)", label: "var(--paper-dim)" },
  active: { border: "var(--signal)", label: "var(--signal)", badge: "running" },
  done: { border: "color-mix(in oklab, var(--paper) 55%, transparent)", label: "var(--paper)", badge: "done" },
  waiting: { border: "var(--signal)", label: "var(--signal)", badge: "awaiting human" },
  skipped: { border: "var(--rule)", label: "color-mix(in oklab, var(--paper-dim) 55%, transparent)" },
  error: { border: "var(--error)", label: "var(--error)", badge: "failed" },
};

function StepNodeView({ data }: NodeProps<Node<FlowData>>) {
  const s = stateStyle[data.state];
  const pulse = data.state === "active" || data.state === "waiting";
  return (
    <div
      className="w-[176px] border bg-ink px-3 py-2.5 transition-[border-color,box-shadow] duration-300"
      style={{
        borderColor: data.selected ? "var(--signal)" : s.border,
        borderStyle: data.kind === "fallback" ? "dashed" : "solid",
        boxShadow: pulse ? "0 0 0 3px var(--signal-dim)" : "none",
      }}
    >
      <Handle type="target" position={data.vertical ? Position.Top : Position.Left} className="!size-1.5 !border-0 !bg-rule" />
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-[12px] leading-tight" style={{ color: s.label }}>
          {data.label}
        </span>
        {data.kind === "human" && (
          <span className="font-mono text-[10px] text-paper-dim" aria-hidden>
            HITL
          </span>
        )}
      </div>
      <p className="mt-1 text-[11.5px] leading-snug text-paper-dim">{data.detail}</p>
      {s.badge && <p className="mt-1.5 font-mono text-[10px] uppercase tracking-wider" style={{ color: s.label }}>{s.badge}</p>}
      <Handle type="source" position={data.vertical ? Position.Bottom : Position.Right} className="!size-1.5 !border-0 !bg-rule" />
      {data.kind !== "fallback" && (
        <Handle id="down" type="source" position={data.vertical ? Position.Right : Position.Bottom} className="!size-1.5 !border-0 !bg-rule" />
      )}
      {data.kind === "fallback" && (
        <Handle id="in-side" type="target" position={data.vertical ? Position.Left : Position.Top} className="!size-1.5 !border-0 !bg-rule" />
      )}
    </div>
  );
}

const nodeTypes = { step: StepNodeView };

/** Edge that sends a signal dot along its path while live; it runs a few passes, then rests. */
type PulseData = { live?: boolean; color?: string; passes?: number };
function PulseEdge({ id, sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition, style, data, label, labelStyle, labelBgStyle }: EdgeProps<Edge<PulseData>>) {
  const [path, lx, ly] = getBezierPath({ sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition });
  const reduce = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  return (
    <>
      <BaseEdge id={id} path={path} style={style} label={label} labelX={lx} labelY={ly} labelStyle={labelStyle} labelBgStyle={labelBgStyle} />
      {data?.live && !reduce && (
        <circle r={3} fill={data.color ?? "var(--signal)"}>
          <animateMotion dur="1.1s" repeatCount={data.passes ?? 3} path={path} fill="freeze" />
        </circle>
      )}
    </>
  );
}
const edgeTypes = { pulse: PulseEdge };

function useVertical(ref: React.RefObject<HTMLDivElement | null>) {
  // Components using this are client-only (ssr: false), so the first render can read the window.
  const [vertical, setVertical] = useState(() => window.innerWidth < 900);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setVertical(e.contentRect.width < 860));
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref]);
  return vertical;
}

/* ---------------- Agent run (simulated, deterministic, no LLM calls) ---------------- */

const MAIN = ["request", "load_context", "score", "retrieve", "narrate", "recommend", "approval", "finalize"];

function runPositions(vertical: boolean): Record<string, { x: number; y: number }> {
  const pos: Record<string, { x: number; y: number }> = {};
  MAIN.forEach((id, i) => (pos[id] = vertical ? { x: 0, y: i * 118 } : { x: i * 208, y: 0 }));
  pos.bm25 = vertical ? { x: 220, y: 3.5 * 118 } : { x: 3.5 * 208, y: 150 };
  pos.template = vertical ? { x: 220, y: 4.5 * 118 } : { x: 4.5 * 208, y: 150 };
  return pos;
}

export function AgentRun() {
  const box = useRef<HTMLDivElement>(null);
  const vertical = useVertical(box);
  const [states, setStates] = useState<Record<string, NodeState>>({});
  const [log, setLog] = useState<string[]>([]);
  const [phase, setPhase] = useState<"idle" | "running" | "waiting" | "done">("idle");
  const [noHits, setNoHits] = useState(false);
  const [llmDown, setLlmDown] = useState(false);
  const timers = useRef<number[]>([]);

  const clear = () => {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
  };
  useEffect(() => clear, []);

  const run = useCallback(() => {
    clear();
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const gap = reduce ? 120 : 720;
    setStates({});
    setLog([]);
    setPhase("running");
    type Ev = { set: Record<string, NodeState>; msg: string };
    const evs: Ev[] = [
      { set: { request: "active" }, msg: "202 Accepted · investigation created, status running" },
      { set: { request: "done", load_context: "active" }, msg: "load_context · transaction and account history loaded" },
      { set: { load_context: "done", score: "active" }, msg: "score_and_explain · risk band and SHAP contributions computed" },
      { set: { score: "done", retrieve: "active" }, msg: "retrieve_evidence · searching policy chunks" },
    ];
    if (noHits) {
      evs.push({ set: { retrieve: "error", bm25: "active" }, msg: "retrieve_evidence · 0 vector hits → BM25 fallback" });
      evs.push({ set: { bm25: "done", narrate: "active" }, msg: "BM25 · keyword search returns policy passages" });
    } else {
      evs.push({ set: { retrieve: "done", bm25: "skipped", narrate: "active" }, msg: "retrieve_evidence · policy passages returned with source ids" });
    }
    if (llmDown) {
      evs.push({ set: { narrate: "error", template: "active" }, msg: "write_narrative · provider unavailable → template narrative" });
      evs.push({ set: { template: "done", recommend: "active" }, msg: "template · narrative rendered from score + evidence" });
    } else {
      evs.push({ set: { narrate: "done", template: "skipped", recommend: "active" }, msg: "write_narrative · narrative drafted by local LLM" });
    }
    evs.push({ set: { recommend: "done", approval: "waiting" }, msg: "interrupt · status awaiting_approval. Nothing is recorded until a human decides." });
    evs.forEach((ev, i) => {
      timers.current.push(
        window.setTimeout(() => {
          setStates((s) => ({ ...s, ...ev.set }));
          setLog((l) => [...l, ev.msg]);
          if (i === evs.length - 1) setPhase("waiting");
        }, i * gap),
      );
    });
  }, [noHits, llmDown]);

  const decide = (approved: boolean) => {
    setStates((s) => ({ ...s, approval: "done", finalize: "active" }));
    setLog((l) => [...l, `decision · ${approved ? "approved" : "rejected"} by analyst; graph resumed from checkpoint`]);
    timers.current.push(
      window.setTimeout(() => {
        setStates((s) => ({ ...s, finalize: "done" }));
        setLog((l) => [...l, `finalize · audit_log written, report generated, status completed (${approved ? "approved" : "rejected"})`]);
        setPhase("done");
      }, 600),
    );
  };

  const reset = () => {
    clear();
    setStates({});
    setLog([]);
    setPhase("idle");
  };


  const pos = runPositions(vertical);
  const nodes: Node<FlowData>[] = runNodes.map((n) => ({
    id: n.id,
    type: "step",
    position: pos[n.id],
    data: { label: n.label, detail: n.detail, kind: n.kind, state: states[n.id] ?? "idle", vertical },
    draggable: false,
    selectable: false,
    focusable: false,
  }));
  const edges: Edge[] = runEdges.map(([a, b]) => {
    const sa = states[a];
    const sb = states[b];
    const live = (sa === "done" || sa === "error") && (sb === "active" || sb === "waiting" || sb === "done");
    const toFallback = b === "bm25" || b === "template";
    const fromFallback = a === "bm25" || a === "template";
    return {
      id: `${a}-${b}`,
      source: a,
      target: b,
      sourceHandle: toFallback ? "down" : undefined,
      targetHandle: toFallback ? "in-side" : undefined,
      type: "pulse",
      data: { live: live && sb === "active", color: toFallback || fromFallback ? "var(--error)" : "var(--signal)", passes: 6 },
      style: {
        stroke: live ? (toFallback || fromFallback ? "var(--error)" : "var(--signal)") : "var(--rule)",
        strokeDasharray: toFallback || fromFallback ? "4 4" : undefined,
        strokeWidth: live ? 1.6 : 1.1,
      },
    };
  });

  return (
    <div>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <button type="button" className="btn btn-primary" onClick={run} disabled={phase === "running"} aria-disabled={phase === "running"}>
          {phase === "idle" ? "Run investigation" : "Run again"}
        </button>
        <fieldset className="flex flex-wrap gap-x-5 gap-y-1" disabled={phase === "running"}>
          <legend className="sr-only">Failure injection</legend>
          <label className="t-data flex min-h-11 cursor-pointer items-center gap-2 text-paper-dim">
            <input type="checkbox" checked={noHits} onChange={(e) => setNoHits(e.target.checked)} className="size-4 accent-[var(--signal)]" />
            Vector search finds nothing
          </label>
          <label className="t-data flex min-h-11 cursor-pointer items-center gap-2 text-paper-dim">
            <input type="checkbox" checked={llmDown} onChange={(e) => setLlmDown(e.target.checked)} className="size-4 accent-[var(--signal)]" />
            LLM provider down
          </label>
        </fieldset>
        {phase !== "idle" && (
          <button type="button" onClick={reset} className="t-label min-h-11 underline-offset-4 hover:text-paper hover:underline">
            Reset
          </button>
        )}
      </div>

      <div ref={box} className="relative mt-6 border border-rule bg-ink/70" style={{ height: vertical ? 960 : 300 }}>
        <ReactFlow
          key={vertical ? "v" : "h"}
          nodes={nodes}
          edges={edges}
          nodeTypes={nodeTypes}
          edgeTypes={edgeTypes}
          fitView
          minZoom={0.2}
          onInit={(rf) => window.setTimeout(() => rf.fitView({ padding: 0.08 }), 60)}
          fitViewOptions={{ padding: 0.08 }}
          nodesDraggable={false}
          nodesConnectable={false}
          elementsSelectable={false}
          panOnDrag={false}
          panOnScroll={false}
          zoomOnScroll={false}
          zoomOnPinch={false}
          zoomOnDoubleClick={false}
          preventScrolling={false}
          proOptions={{ hideAttribution: false }}
          aria-label="Investigation agent workflow"
        />
        {phase === "waiting" && (
          <div className="absolute inset-x-3 bottom-3 flex flex-wrap items-center gap-3 border border-signal bg-ink px-4 py-3 sm:inset-x-auto sm:right-3">
            <span className="t-data text-signal">Human approval required</span>
            <button type="button" className="btn btn-primary !min-h-10 !py-2" onClick={() => decide(true)}>
              Approve
            </button>
            <button type="button" className="btn !min-h-10 !py-2" onClick={() => decide(false)}>
              Reject
            </button>
          </div>
        )}
      </div>

      <div className="mt-4 grid gap-2 md:grid-cols-12">
        <p className="t-label md:col-span-3">Run log</p>
        <ol className="t-data grid gap-1.5 text-paper-dim md:col-span-9" aria-live="polite">
          {log.length === 0 && <li>Simulated in your browser: no model is called. Each step mirrors a node in the platform&apos;s LangGraph workflow.</li>}
          {log.map((l, i) => (
            <li key={i} className={i === log.length - 1 ? "text-paper" : ""}>
              <span className="text-paper-dim/60">{String(i + 1).padStart(2, "0")} </span>
              {l}
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

/* ---------------- Architecture (click a component for details) ---------------- */

const ARCH_POS: Record<string, [number, number]> = {
  analyst: [0, 0],
  ui: [0, 130],
  api: [230, 130],
  service: [460, 130],
  graph: [690, 130],
  scorer: [920, 0],
  retriever: [920, 130],
  llm: [920, 260],
  registry: [1150, 0],
  appdb: [1150, 165],
  ckpt: [1150, 330],
  offline: [690, 330],
};

export function Architecture() {
  const box = useRef<HTMLDivElement>(null);
  const vertical = useVertical(box);
  const [sel, setSel] = useState("graph");
  const selected = archNodes.find((n) => n.id === sel)!;

  const nodes: Node<FlowData>[] = useMemo(
    () =>
      archNodes.map((n) => {
        const [x, y] = ARCH_POS[n.id];
        return {
          id: n.id,
          type: "step",
          position: vertical ? { x: y * 0.62, y: x * 0.5 } : { x, y },
          data: {
            label: n.label,
            detail: n.group,
            state: n.id === sel ? "done" : "idle",
            vertical,
            selected: n.id === sel,
          },
          draggable: false,
          focusable: false,
        };
      }),
    [sel, vertical],
  );
  const edges: Edge[] = archEdges.map(([a, b, label]) => {
    const on = a === sel || b === sel;
    return {
      id: `${a}-${b}`,
      source: a,
      target: b,
      label,
      labelStyle: { fill: "var(--paper-dim)", fontFamily: "var(--font-mono)", fontSize: 10 },
      labelBgStyle: { fill: "var(--ink)" },
      style: { stroke: on ? "var(--signal)" : "var(--rule)", strokeWidth: on ? 1.6 : 1.1 },
      type: "pulse",
      data: { live: on, passes: 3 },
    };
  });

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <div ref={box} className="relative border border-rule bg-ink/70 lg:col-span-8" style={{ height: vertical ? 760 : 460 }}>
        <ReactFlow
          key={vertical ? "v" : "h"}
          nodes={nodes}
          edges={edges}
          nodeTypes={nodeTypes}
          edgeTypes={edgeTypes}
          onNodeClick={(_, n) => setSel(n.id)}
          fitView
          minZoom={0.2}
          onInit={(rf) => window.setTimeout(() => rf.fitView({ padding: 0.08 }), 60)}
          fitViewOptions={{ padding: 0.08 }}
          nodesDraggable={false}
          nodesConnectable={false}
          panOnDrag={false}
          panOnScroll={false}
          zoomOnScroll={false}
          zoomOnPinch={false}
          zoomOnDoubleClick={false}
          preventScrolling={false}
          aria-label="Fraud platform system architecture"
        />
      </div>
      <div className="lg:col-span-4">
        <p className="t-label">Component</p>
        <h4 className="t-heading mt-2">{selected.label}</h4>
        <p className="mt-3 text-paper-dim" aria-live="polite">
          {selected.detail}
        </p>
        <p className="t-label mt-8 mb-2">All components</p>
        <ul className="flex flex-wrap gap-1.5">
          {archNodes.map((n) => (
            <li key={n.id}>
              <button
                type="button"
                onClick={() => setSel(n.id)}
                aria-pressed={n.id === sel}
                className={`t-data min-h-9 border px-2.5 py-1 transition-colors ${n.id === sel ? "border-signal text-paper" : "border-rule text-paper-dim hover:text-paper"}`}
              >
                {n.label}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
