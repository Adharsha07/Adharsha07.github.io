"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight } from "./Icons";
import {
  boundaries,
  chips,
  edges,
  flows,
  groupsOrder,
  nodes,
  VIEW,
  type ArchChip,
  type ArchEdge,
  type ArchKind,
  type ArchNode,
} from "@/content/architecture";

type State = "idle" | "on" | "dim";

/** Polyline → path with rounded corners. */
function roundedPath(pts: [number, number][], r = 12) {
  let d = `M${pts[0][0]} ${pts[0][1]}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const [px, py] = pts[i - 1];
    const [cx, cy] = pts[i];
    const [nx, ny] = pts[i + 1];
    const l1 = Math.hypot(cx - px, cy - py);
    const l2 = Math.hypot(nx - cx, ny - cy);
    const k = Math.min(r, l1 / 2, l2 / 2);
    const ax = cx - ((cx - px) / l1) * k;
    const ay = cy - ((cy - py) / l1) * k;
    const bx = cx + ((nx - cx) / l2) * k;
    const by = cy + ((ny - cy) / l2) * k;
    d += ` L${ax} ${ay} Q${cx} ${cy} ${bx} ${by}`;
  }
  const [lx, ly] = pts[pts.length - 1];
  return d + ` L${lx} ${ly}`;
}

function Icon({ kind, x, y }: { kind: ArchKind; x: number; y: number }) {
  const p = { fill: "none", stroke: "currentColor", strokeWidth: 1.4, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  const g = (children: React.ReactNode) => (
    <g transform={`translate(${x} ${y})`} className="arch-icon" aria-hidden="true">
      {children}
    </g>
  );
  switch (kind) {
    case "person":
      return g(<><circle cx="8" cy="5" r="3" {...p} /><path d="M2.5 15c.8-3.2 3-4.8 5.5-4.8s4.7 1.6 5.5 4.8" {...p} /></>);
    case "ui":
      return g(<><rect x="1.5" y="2.5" width="13" height="11" rx="1.5" {...p} /><path d="M1.5 6h13" {...p} /></>);
    case "api":
      return g(<path d="M5.5 3.5 2 8l3.5 4.5M10.5 3.5 14 8l-3.5 4.5" {...p} />);
    case "service":
      return g(<><circle cx="8" cy="8" r="2.6" {...p} /><path d="M8 1.5v2.2M8 12.3v2.2M1.5 8h2.2M12.3 8h2.2M3.4 3.4l1.6 1.6M11 11l1.6 1.6M3.4 12.6 5 11M11 5l1.6-1.6" {...p} /></>);
    case "graph":
      return g(<><circle cx="3.5" cy="4" r="1.8" {...p} /><circle cx="12.5" cy="4" r="1.8" {...p} /><circle cx="8" cy="12.5" r="1.8" {...p} /><path d="M5.3 4h5.4M4.5 5.6l2.6 5.2M11.5 5.6l-2.6 5.2" {...p} /></>);
    case "component":
      return g(<><rect x="3.5" y="3.5" width="9" height="9" rx="1.2" {...p} /><path d="M6 1.5v2M10 1.5v2M6 12.5v2M10 12.5v2M1.5 6h2M1.5 10h2M12.5 6h2M12.5 10h2" {...p} /></>);
    case "store":
      return g(<><ellipse cx="8" cy="3.8" rx="5.5" ry="2" {...p} /><path d="M2.5 3.8v8.4c0 1.1 2.5 2 5.5 2s5.5-.9 5.5-2V3.8M2.5 8c0 1.1 2.5 2 5.5 2s5.5-.9 5.5-2" {...p} /></>);
    case "file":
      return g(<><path d="M3.5 1.5h6l3 3v10h-9z" {...p} /><path d="M9.5 1.5v3h3" {...p} /></>);
    case "model":
      return g(<><circle cx="8" cy="8" r="2.4" {...p} /><path d="M8 1.5v3M8 11.5v3M1.5 8h3M11.5 8h3M3.6 3.6l2 2M10.4 10.4l2 2M3.6 12.4l2-2M10.4 5.6l2-2" {...p} /></>);
    case "cli":
      return g(<><rect x="1.5" y="2.5" width="13" height="11" rx="1.5" {...p} /><path d="m4.5 6.5 2 1.8-2 1.8M8.5 10.5h3" {...p} /></>);
  }
}

const allNodes = new Map<string, ArchNode>(nodes.map((n) => [n.id, n]));
const allChips = new Map<string, ArchChip>(chips.map((c) => [c.id, c]));

function neighbours(id: string) {
  const set = new Set<string>([id]);
  const isGroup = id === "graph" || id === "cli";
  const prefix = id === "graph" ? "s:" : "c:";
  edges.forEach((e) => {
    const touches = e.from === id || e.to === id || (isGroup && (e.from.startsWith(prefix) || e.to.startsWith(prefix)));
    if (touches) {
      set.add(e.id);
      set.add(e.from);
      set.add(e.to);
    }
  });
  if (isGroup) chips.filter((c) => c.parent === id).forEach((c) => set.add(c.id));
  // A chip lights its parent; a parent's edge lights the chip it starts from.
  [...set].forEach((x) => {
    const c = allChips.get(x);
    if (c) set.add(c.parent);
  });
  return set;
}

function useWide(ref: React.RefObject<HTMLDivElement | null>) {
  const [wide, setWide] = useState(() => typeof window !== "undefined" && window.innerWidth >= 1180);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setWide(e.contentRect.width >= 1080));
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref]);
  return wide;
}

export default function ArchitectureMap() {
  const box = useRef<HTMLDivElement>(null);
  const wide = useWide(box);
  const [flowId, setFlowId] = useState<string | null>(null);
  const [step, setStep] = useState(-1);
  const [playing, setPlaying] = useState(false);
  const [selected, setSelected] = useState("graph");
  const [hover, setHover] = useState<string | null>(null);
  const [reduce, setReduce] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const on = () => setReduce(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);

  const flow = flows.find((f) => f.id === flowId) ?? null;

  useEffect(() => {
    if (!playing || !flow) return;
    const t = window.setTimeout(() => {
      if (step < flow.steps.length - 1) setStep((s) => s + 1);
      else setPlaying(false);
    }, 2400);
    return () => window.clearTimeout(t);
  }, [playing, step, flow]);

  const active = useMemo(() => {
    if (flow && step >= 0) return new Set(flow.steps[step].ids);
    if (hover) return neighbours(hover);
    return null;
  }, [flow, step, hover]);
  const st = (id: string): State => (active ? (active.has(id) ? "on" : "dim") : "idle");

  const startFlow = (id: string) => {
    setFlowId(id);
    setStep(0);
    setPlaying(true);
  };
  const reset = () => {
    setFlowId(null);
    setStep(-1);
    setPlaying(false);
  };
  const select = (id: string) => setSelected(id);

  const sel = allNodes.get(selected) ?? allChips.get(selected);
  const selTitle = sel ? sel.label : "";
  const selSub = sel && "sub" in sel ? sel.sub : sel && "parent" in sel ? (sel.parent === "graph" ? `LangGraph node ${sel.index} of 7` : "Offline CLI command") : "";

  const keyAct = (fn: () => void) => (e: React.KeyboardEvent) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      fn();
    }
  };

  return (
    <div ref={box}>
      {/* Flow controls: one row above the diagram */}
      <div className="flex flex-wrap items-center gap-x-2 gap-y-2">
        <span className="t-label mr-2">Trace a flow</span>
        <div role="group" aria-label="Flows" className="flex flex-wrap gap-1.5">
          {flows.map((f) => (
            <button
              key={f.id}
              type="button"
              aria-pressed={flowId === f.id}
              onClick={() => (flowId === f.id ? reset() : startFlow(f.id))}
              className={`arch-flow-btn ${flowId === f.id ? "is-on" : ""}`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {flow && step >= 0 && (
        <div className="arch-now" aria-live="polite">
          <div className="min-w-0 flex-1">
            <p className="t-data text-signal">
              Step {step + 1} of {flow.steps.length} · {flow.label}
            </p>
            <p className="mt-1 text-[15px] leading-snug text-paper">{flow.steps[step].text}</p>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <button type="button" className="arch-ctl" onClick={() => { setStep((x) => Math.max(0, x - 1)); setPlaying(false); }} disabled={step <= 0} aria-label="Previous step">
              <ArrowLeft />
            </button>
            <button
              type="button"
              className="arch-ctl wide"
              onClick={() => (step >= flow.steps.length - 1 && !playing ? (setStep(0), setPlaying(true)) : setPlaying((p) => !p))}
            >
              {playing ? "Pause" : step >= flow.steps.length - 1 ? "Replay" : "Play"}
            </button>
            <button type="button" className="arch-ctl" onClick={() => { setStep((x) => Math.min(flow.steps.length - 1, x + 1)); setPlaying(false); }} disabled={step >= flow.steps.length - 1} aria-label="Next step">
              <ArrowRight />
            </button>
            <button type="button" className="arch-ctl wide" onClick={reset}>
              Show all
            </button>
          </div>
        </div>
      )}

      {wide ? (
        <div className="arch-canvas mt-5" onMouseLeave={() => setHover(null)}>
          <svg viewBox={`0 0 ${VIEW.w} ${VIEW.h}`} role="group" aria-label="System architecture of the fraud intelligence platform">
            <defs>
              <marker id="arch-arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                <path d="M0 0 8 4 0 8z" fill="var(--arch-edge)" />
              </marker>
              <marker id="arch-arrow-on" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                <path d="M0 0 8 4 0 8z" fill="var(--signal)" />
              </marker>
            </defs>

            {boundaries.map((b) => (
              <g key={b.id} className={`arch-boundary ${b.id}`} aria-hidden="true">
                <rect x={b.x} y={b.y} width={b.w} height={b.h} rx="12" />
                <text x={b.x + 2} y={b.labelPos === "bottom" ? b.y + b.h + 16 : b.y - 8}>
                  {b.label}
                </text>
              </g>
            ))}

            {edges.map((e, i) => (
              <EdgeView
                key={e.id}
                e={e}
                i={i}
                state={st(e.id)}
                drift={!reduce && st(e.id) === "idle"}
                pulse={!reduce && !!flow && step >= 0 && st(e.id) === "on"}
                pulseKey={`${flowId}-${step}`}
              />
            ))}

            {nodes
              .filter((n) => n.kind !== "graph" && n.kind !== "cli")
              .map((n) => (
                <g
                  key={n.id}
                  className={`arch-node k-${n.kind} ${st(n.id)} ${selected === n.id ? "sel" : ""}`}
                  role="button"
                  tabIndex={0}
                  aria-pressed={selected === n.id}
                  onClick={() => select(n.id)}
                  onKeyDown={keyAct(() => select(n.id))}
                  onMouseEnter={() => setHover(n.id)}
                  onFocus={() => setHover(n.id)}
                  onBlur={() => setHover(null)}
                >
                  <rect className="box" x={n.rect.x} y={n.rect.y} width={n.rect.w} height={n.rect.h} rx="8" />
                  <Icon kind={n.kind} x={n.rect.x + 12} y={n.rect.y + n.rect.h / 2 - 8} />
                  <text className="title" x={n.rect.x + 36} y={n.rect.y + n.rect.h / 2 - 2}>
                    {n.label}
                  </text>
                  <text className="sub" x={n.rect.x + 36} y={n.rect.y + n.rect.h / 2 + 12}>
                    {n.sub}
                  </text>
                </g>
              ))}

            {(["graph", "cli"] as const).map((pid) => {
              const n = allNodes.get(pid)!;
              const own = chips.filter((c) => c.parent === pid);
              const chipX = pid === "graph" ? 612 : 24;
              const chipW = pid === "graph" ? 156 : 128;
              const chipH = pid === "graph" ? 40 : 28;
              return (
                <g key={pid} className={`arch-group k-${n.kind} ${st(pid)} ${selected === pid ? "sel" : ""}`}>
                  <g
                    role="button"
                    tabIndex={0}
                      aria-pressed={selected === pid}
                    onClick={() => select(pid)}
                    onKeyDown={keyAct(() => select(pid))}
                    onMouseEnter={() => setHover(pid)}
                    onFocus={() => setHover(pid)}
                    onBlur={() => setHover(null)}
                    className="arch-node-head"
                  >
                    <rect className="box" x={n.rect.x} y={n.rect.y} width={n.rect.w} height={n.rect.h} rx="10" />
                    <Icon kind={n.kind} x={n.rect.x + 12} y={n.rect.y + 12} />
                    <text className="title" x={n.rect.x + 36} y={n.rect.y + 22}>
                      {n.label}
                    </text>
                    <text className="sub" x={n.rect.x + 36} y={n.rect.y + 36}>
                      {n.sub}
                    </text>
                  </g>
                  {own.map((c) => (
                    <g
                      key={c.id}
                      className={`arch-chip ${st(c.id)} ${selected === c.id ? "sel" : ""} ${c.human ? "human" : ""}`}
                      role="button"
                      tabIndex={0}
                      aria-pressed={selected === c.id}
                      onClick={() => select(c.id)}
                      onKeyDown={keyAct(() => select(c.id))}
                      onMouseEnter={() => setHover(c.id)}
                      onFocus={() => setHover(c.id)}
                      onBlur={() => setHover(null)}
                    >
                      <rect className="box" x={chipX} y={c.y - chipH / 2} width={chipW} height={chipH} rx="6" />
                      {pid === "graph" && (
                        <text className="idx" x={chipX + 10} y={c.y + 4}>
                          {c.index}
                        </text>
                      )}
                      <text className="label" x={chipX + (pid === "graph" ? 26 : 10)} y={c.y + 4}>
                        {c.label}
                      </text>
                      {c.human && (
                        <text className="tag" x={chipX + chipW - 10} y={c.y + 4} textAnchor="end">
                          HUMAN
                        </text>
                      )}
                    </g>
                  ))}
                </g>
              );
            })}
          </svg>
        </div>
      ) : (
        <CardView st={st} selected={selected} select={select} setHover={setHover} />
      )}

      {/* Steps + details */}
      <div className="mt-6 grid gap-8 lg:grid-cols-12">
        <div className="lg:col-span-7">
          {flow ? (
            <>
              <p className="t-label">{flow.label}</p>
              <p className="mt-2 text-paper-dim">{flow.summary}</p>
              <ol className="mt-4 grid gap-1">
                {flow.steps.map((s, i) => (
                  <li key={i}>
                    <button
                      type="button"
                      aria-current={i === step ? "step" : undefined}
                      onClick={() => {
                        setStep(i);
                        setPlaying(false);
                      }}
                      className={`arch-step ${i === step ? "is-on" : i < step ? "is-done" : ""}`}
                    >
                      <span className="n">{String(i + 1).padStart(2, "0")}</span>
                      <span>{s.text}</span>
                    </button>
                  </li>
                ))}
              </ol>
            </>
          ) : (
            <p className="text-paper-dim">
              Choose a flow to trace it through the system step by step, or hover any component to see what it talks to.
              Select a component for details.
            </p>
          )}
        </div>
        <div className="lg:col-span-5" aria-live="polite">
          <p className="t-label">Component</p>
          <h4 className="t-heading mt-2">{selTitle}</h4>
          <p className="t-data mt-1 text-paper-dim">{selSub}</p>
          <p className="mt-3 max-w-[60ch] text-paper-dim">{sel?.detail}</p>
        </div>
      </div>
    </div>
  );
}

function EdgeView({ e, i, state, drift, pulse, pulseKey }: { e: ArchEdge; i: number; state: State; drift: boolean; pulse: boolean; pulseKey: string }) {
  const d = roundedPath(e.points);
  return (
    <g className={`arch-edge ${state}`} aria-hidden="true">
      <path d={d} markerEnd={state === "on" ? "url(#arch-arrow-on)" : "url(#arch-arrow)"} />
      {/* At rest, a slow dot shows which way each connection flows (a negative start spreads them out). */}
      {drift && (
        <circle r="2.4" className="arch-drift">
          <animateMotion dur="3.2s" begin={`-${(i % 9) * 0.37}s`} repeatCount="indefinite" path={d} />
        </circle>
      )}
      {e.label && e.labelAt && (
        <g className="arch-edge-label">
          <rect x={e.labelAt[0] - e.label.length * 3.3 - 6} y={e.labelAt[1] - 9} width={e.label.length * 6.6 + 12} height="18" rx="9" />
          <text x={e.labelAt[0]} y={e.labelAt[1] + 3.5} textAnchor="middle">
            {e.label}
          </text>
        </g>
      )}
      {pulse && (
        <circle key={pulseKey} r="4" className="arch-pulse">
          <animateMotion dur="1.3s" repeatCount="3" path={d} fill="freeze" />
        </circle>
      )}
    </g>
  );
}

/** Narrow screens: the same components grouped by process, with the same highlighting and selection. */
function CardView({
  st,
  selected,
  select,
  setHover,
}: {
  st: (id: string) => State;
  selected: string;
  select: (id: string) => void;
  setHover: (id: string | null) => void;
}) {
  return (
    <div className="mt-5 grid gap-3 sm:grid-cols-2">
      {groupsOrder.map((g) => {
        const members = nodes.filter((n) => n.group === g);
        return (
          <section key={g} className="arch-card" aria-label={g}>
            <p className="t-label">{g}</p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {members.map((n) => (
                <div key={n.id} className="contents">
                  <button
                    type="button"
                    aria-pressed={selected === n.id}
                    onClick={() => select(n.id)}
                    onMouseEnter={() => setHover(n.id)}
                    onMouseLeave={() => setHover(null)}
                    className={`arch-chip-btn ${st(n.id)} ${selected === n.id ? "sel" : ""}`}
                  >
                    <span className="font-medium">{n.label}</span> <span className="text-paper-dim">{n.sub}</span>
                  </button>
                  {(n.id === "graph" || n.id === "cli") && (
                    <ol className="flex w-full flex-wrap gap-1.5 pl-3">
                      {chips
                        .filter((c) => c.parent === n.id)
                        .map((c) => (
                          <li key={c.id}>
                            <button
                              type="button"
                              aria-pressed={selected === c.id}
                              onClick={() => select(c.id)}
                              className={`arch-chip-btn small ${st(c.id)} ${selected === c.id ? "sel" : ""}`}
                            >
                              {n.id === "graph" ? `${c.index} · ` : ""}
                              {c.label}
                            </button>
                          </li>
                        ))}
                    </ol>
                  )}
                </div>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
