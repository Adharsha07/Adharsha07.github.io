"use client";

import "@xyflow/react/dist/style.css";
import { BaseEdge, getBezierPath, Handle, Position, ReactFlow, type Edge, type EdgeProps, type Node, type NodeProps } from "@xyflow/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { runEdges, runNodes } from "@/content/systems";

type NodeState = "idle" | "active" | "done" | "waiting" | "skipped" | "error";
type FlowData = { label: string; detail: string; kind?: string; state: NodeState; vertical: boolean };

const BADGE: Partial<Record<NodeState, string>> = { active: "running", done: "done", waiting: "awaiting human", error: "failed" };
const SIDES = ["Left", "Right", "Top", "Bottom"] as const;

/** One step of the run: a lit glass card. The human approval step is warm, fallbacks dashed (styles: .flow-node). */
function StepNodeView({ data }: NodeProps<Node<FlowData>>) {
  const badge = BADGE[data.state];
  return (
    <div className={`flow-node is-${data.state} kind-${data.kind ?? "step"} ${data.vertical ? "" : "is-wide"}`}>
      {SIDES.map((side) => (
        <span key={side}>
          <Handle type="target" id={`t${side[0]}`} position={Position[side]} className="archf-handle" />
          <Handle type="source" id={`s${side[0]}`} position={Position[side]} className="archf-handle" />
        </span>
      ))}
      <div className="flex items-center justify-between gap-2">
        <span className="flow-label">{data.label}</span>
        {data.kind === "human" && (
          <span className="flow-chip" aria-hidden>
            HITL
          </span>
        )}
      </div>
      <p className="flow-detail">{data.detail}</p>
      {badge && <p className="flow-badge">{badge}</p>}
    </div>
  );
}

const nodeTypes = { step: StepNodeView };

/** Edge that sends a signal dot along its path while live; it runs a few passes, then rests. */
type PulseData = { live?: boolean; idle?: boolean; i?: number; color?: string; passes?: number };
function PulseEdge({ id, sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition, style, data, label, labelStyle, labelBgStyle }: EdgeProps<Edge<PulseData>>) {
  const [path, lx, ly] = getBezierPath({ sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition });
  const reduce = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  return (
    <>
      <BaseEdge id={id} path={path} style={style} label={label} labelX={lx} labelY={ly} labelStyle={labelStyle} labelBgStyle={labelBgStyle} />
      {data?.live && !reduce && (
        <circle r={4} fill={data.color ?? "var(--signal)"} className="flow-dot">
          <animateMotion dur="1.1s" repeatCount={data.passes ?? 3} path={path} fill="freeze" />
        </circle>
      )}
      {data?.idle && !reduce && (
        <circle r={2.6} fill="var(--signal)" opacity={0.8} className="flow-dot">
          <animateMotion dur="2.6s" repeatCount="indefinite" path={path} begin={`-${((data.i ?? 0) * 0.55) % 2.6}s`} />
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

const COL = 268;
const ROW = 168;
function runPositions(vertical: boolean): Record<string, { x: number; y: number }> {
  const pos: Record<string, { x: number; y: number }> = {};
  if (vertical) {
    MAIN.forEach((id, i) => (pos[id] = { x: 0, y: i * 118 }));
    pos.bm25 = { x: 220, y: 3.5 * 118 };
    pos.template = { x: 220, y: 4.5 * 118 };
    return pos;
  }
  MAIN.forEach((id, i) => (pos[id] = i < 4 ? { x: i * COL, y: 0 } : { x: (7 - i) * COL, y: ROW }));
  pos.bm25 = { x: 4 * COL, y: ROW / 2 };
  pos.template = { x: 2.5 * COL, y: ROW * 1.85 };
  return pos;
}

/** Which sides an edge leaves and enters by (handle ids: s/t + L, R, T, B). */
function sides(a: string, b: string, vertical: boolean): [string, string] {
  const fallback: Record<string, [string, string]> = vertical
    ? { "retrieve-bm25": ["sR", "tT"], "bm25-narrate": ["sB", "tR"], "narrate-template": ["sR", "tT"], "template-recommend": ["sB", "tR"] }
    : { "retrieve-bm25": ["sR", "tT"], "bm25-narrate": ["sB", "tR"], "narrate-template": ["sB", "tR"], "template-recommend": ["sL", "tB"] };
  const hit = fallback[`${a}-${b}`];
  if (hit) return hit;
  if (vertical || a === "retrieve") return ["sB", "tT"];
  return MAIN.indexOf(a) < 3 ? ["sR", "tL"] : ["sL", "tR"];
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
  const edges: Edge[] = runEdges.map(([a, b], i) => {
    const sa = states[a];
    const sb = states[b];
    const live = (sa === "done" || sa === "error") && (sb === "active" || sb === "waiting" || sb === "done");
    const toFallback = b === "bm25" || b === "template";
    const fromFallback = a === "bm25" || a === "template";
    const side = toFallback || fromFallback;
    const [sourceHandle, targetHandle] = sides(a, b, vertical);
    return {
      id: `${a}-${b}`,
      source: a,
      target: b,
      sourceHandle,
      targetHandle,
      type: "pulse",
      data: { live: live && sb === "active", idle: phase === "idle" && !side, i, color: side ? "var(--error)" : "var(--signal)", passes: 6 },
      style: {
        stroke: live
          ? side
            ? "var(--error)"
            : "var(--signal)"
          : `color-mix(in oklab, ${side ? "var(--paper-dim)" : "var(--signal)"} ${side ? 45 : 50}%, transparent)`,
        strokeDasharray: side ? "5 5" : undefined,
        strokeWidth: live ? 2.2 : 1.5,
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

      <div ref={box} className="flow-box relative mt-6" style={{ height: vertical ? 960 : 460 }}>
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
          <div className="absolute inset-x-3 bottom-3 flex flex-wrap items-center gap-3 rounded-2xl border border-signal bg-ink px-4 py-3 sm:inset-x-auto sm:left-3">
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
