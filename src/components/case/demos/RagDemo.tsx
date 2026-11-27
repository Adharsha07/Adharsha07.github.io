"use client";

import { useEffect, useRef, useState } from "react";

/**
 * HCA: an agentic RAG workflow over a fictional hospital's internal policies. Everything here is synthetic and
 * deterministic: the plan, retrieval scores, access filter, grounding check and safety filter are scripted to show
 * how such a workflow behaves, not computed by a model.
 */

type Doc = { id: string; title: string; text: string; restricted?: boolean };
type Sentence = { text: string; cites: string[] };
type Question = { q: string; hits: { id: string; score: number }[]; draft: Sentence[]; action?: string };

const DOCS: Record<string, Doc> = {
  S1: { id: "S1", title: "Equipment requests policy", text: "After-hours biomedical equipment is requested through the facilities desk, which logs a ticket and dispatches on-call staff." },
  S2: { id: "S2", title: "After-hours contacts", text: "The facilities desk is staffed around the clock and is the single contact point for equipment and maintenance outside business hours." },
  S3: { id: "S3", title: "Capital purchase approvals", text: "Purchases above the department threshold need director approval before an order is placed.", restricted: true },
  S4: { id: "S4", title: "Visitor access procedure", text: "Visitors to the east wing sign in at the main reception and receive a dated badge valid for the visit." },
  S5: { id: "S5", title: "Badge office hours", text: "The badge office issues visitor badges from 7:00 to 21:00; outside those hours reception issues temporary badges." },
  S6: { id: "S6", title: "Nursing onboarding checklist", text: "In week one, new nurses complete orientation, system access set-up, safety training and a supervised shift." },
  S7: { id: "S7", title: "Mandatory training modules", text: "Safety and information-governance modules must be completed before unsupervised access to clinical systems." },
  S8: { id: "S8", title: "Staffing budget memo", text: "Budget assumptions for next year's staffing plan, for department managers only.", restricted: true },
};

const QUESTIONS: Question[] = [
  {
    q: "How do I request biomedical equipment after hours?",
    hits: [
      { id: "S1", score: 0.91 },
      { id: "S2", score: 0.86 },
      { id: "S3", score: 0.62 },
    ],
    draft: [
      { text: "Request after-hours biomedical equipment through the facilities desk.", cites: ["S1", "S2"] },
      { text: "The desk logs a ticket and dispatches on-call staff.", cites: ["S1"] },
      { text: "Requests are usually fulfilled within 30 minutes.", cites: [] },
    ],
    action: "Open an equipment request ticket",
  },
  {
    q: "What is the visitor badge procedure for the east wing?",
    hits: [
      { id: "S4", score: 0.93 },
      { id: "S5", score: 0.81 },
      { id: "S8", score: 0.41 },
    ],
    draft: [
      { text: "Visitors sign in at main reception and receive a dated badge for the visit.", cites: ["S4"] },
      { text: "Between 21:00 and 7:00, reception issues temporary badges instead of the badge office.", cites: ["S5"] },
      { text: "Badges can also be printed at the east wing entrance.", cites: [] },
    ],
  },
  {
    q: "What must a new nurse complete in their first week?",
    hits: [
      { id: "S6", score: 0.94 },
      { id: "S7", score: 0.84 },
      { id: "S8", score: 0.38 },
    ],
    draft: [
      { text: "Week one covers orientation, system access set-up, safety training and a supervised shift.", cites: ["S6"] },
      { text: "Safety and information-governance modules come before unsupervised access to clinical systems.", cites: ["S7"] },
      { text: "Most nurses also shadow a charge nurse for two weeks.", cites: [] },
    ],
    action: "Assign the onboarding checklist",
  },
];

const STEPS = ["Plan", "Retrieve", "Draft", "Grounding", "Safety", "Answer"] as const;

export default function RagDemo() {
  const [qi, setQi] = useState(0);
  const [manager, setManager] = useState(false);
  const [step, setStep] = useState(-1);
  const [approval, setApproval] = useState<"pending" | "approved" | "declined" | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const q = QUESTIONS[qi];

  const run = () => {
    if (timer.current) clearTimeout(timer.current);
    setApproval(null);
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) {
      setStep(STEPS.length - 1);
      return;
    }
    setStep(0);
    const tick = (k: number) => {
      timer.current = setTimeout(() => {
        setStep(k);
        if (k < STEPS.length - 1) tick(k + 1);
      }, 750);
    };
    tick(1);
  };
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const visible = q.hits.filter((h) => manager || !DOCS[h.id].restricted);
  const withheld = q.hits.length - visible.length;
  const kept = q.draft.filter((s) => s.cites.length > 0 && s.cites.every((c) => visible.some((v) => v.id === c)));
  const grounding = Math.round((kept.length / q.draft.length) * 100);
  const done = (k: number) => step >= k;

  return (
    <div className="grid gap-8 lg:grid-cols-12">
      <div className="lg:col-span-5">
        <p className="t-label mb-3">Question</p>
        <div className="grid gap-2" role="radiogroup" aria-label="Question">
          {QUESTIONS.map((x, i) => (
            <button
              key={x.q}
              type="button"
              role="radio"
              aria-checked={qi === i}
              className={`demo-option ${qi === i ? "is-on" : ""}`}
              onClick={() => {
                setQi(i);
                setStep(-1);
                setApproval(null);
              }}
            >
              {x.q}
            </button>
          ))}
        </div>
        <p className="t-label mt-6 mb-3">Signed in as</p>
        <div className="demo-seg" role="radiogroup" aria-label="Access level">
          {[
            ["Staff", false],
            ["Manager", true],
          ].map(([l, v]) => (
            <button key={l as string} type="button" role="radio" aria-checked={manager === v} className={manager === v ? "is-on" : ""} onClick={() => { setManager(v as boolean); setStep(-1); }}>
              {l as string}
            </button>
          ))}
        </div>
        <button type="button" className="btn btn-primary mt-6" onClick={run}>
          Run the workflow
        </button>
        <ol className="demo-steps mt-8" aria-label="Workflow progress">
          {STEPS.map((s, k) => (
            <li key={s} className={step === k ? "is-active" : done(k) ? "is-done" : ""}>
              <span aria-hidden className="demo-step-dot" />
              {s}
              <span className="sr-only">{step === k ? " (running)" : done(k) ? " (done)" : ""}</span>
            </li>
          ))}
        </ol>
      </div>

      <div className="lg:col-span-7 grid content-start gap-4" aria-live="polite">
        {step < 0 && <p className="demo-empty">Choose a question and run the workflow.</p>}
        {done(0) && (
          <section className="demo-card">
            <p className="t-label case-accent-text">Plan · LangGraph supervisor</p>
            <p className="mt-2 text-[15px]">Retrieve policy passages → draft an answer → validate grounding → safety filter → propose an action{q.action ? "" : " (none needed)"}.</p>
          </section>
        )}
        {done(1) && (
          <section className="demo-card">
            <p className="t-label case-accent-text">Retrieve · vector search with access filter</p>
            <ul className="mt-3 grid gap-2">
              {q.hits.map((h) => {
                const d = DOCS[h.id];
                const blocked = d.restricted && !manager;
                return (
                  <li key={h.id} className={`demo-hit ${blocked ? "is-blocked" : ""}`}>
                    <span className="t-data">{h.id}</span>
                    <span className="flex-1">{blocked ? "Restricted document" : d.title}</span>
                    <span className="demo-meter" aria-hidden>
                      <span style={{ width: `${h.score * 100}%` }} />
                    </span>
                    <span className="t-data">{blocked ? "withheld" : h.score.toFixed(2)}</span>
                  </li>
                );
              })}
            </ul>
            {withheld > 0 && <p className="t-data mt-3 text-paper-dim">{withheld} passage withheld: it needs manager access.</p>}
          </section>
        )}
        {done(3) && (
          <section className="demo-card">
            <p className="t-label case-accent-text">Grounding check · every sentence against its sources</p>
            <ul className="mt-3 grid gap-2 text-[15px]">
              {q.draft.map((s) => {
                const ok = kept.includes(s);
                return (
                  <li key={s.text} className={`demo-claim ${ok ? "is-ok" : "is-cut"}`}>
                    <span className="t-data">{ok ? "supported" : "removed"}</span>
                    <span>{s.text}</span>
                  </li>
                );
              })}
            </ul>
            <p className="t-data mt-3 text-paper-dim">Grounding: {grounding}% of draft sentences supported; unsupported sentences are cut, not shown.</p>
          </section>
        )}
        {done(4) && (
          <section className="demo-card">
            <p className="t-label case-accent-text">Safety filter</p>
            <p className="mt-2 text-[15px]">No personal or patient identifiers in the answer; output allowed.</p>
          </section>
        )}
        {done(5) && (
          <section className="demo-card is-answer">
            <p className="t-label case-accent-text">Answer</p>
            <p className="mt-2">
              {kept.map((s) => (
                <span key={s.text}>
                  {s.text}{" "}
                  {s.cites.map((c) => (
                    <sup key={c} className="t-data">[{c}]</sup>
                  ))}{" "}
                </span>
              ))}
            </p>
            <ul className="mt-3 grid gap-1">
              {[...new Set(kept.flatMap((s) => s.cites))].map((c) => (
                <li key={c} className="t-data text-paper-dim">
                  [{c}] {DOCS[c].title}: “{DOCS[c].text}”
                </li>
              ))}
            </ul>
            {q.action && (
              <div className="demo-approval mt-5">
                <p className="text-[15px]">
                  Proposed action: <span className="text-paper">{q.action}</span>. It needs a person&apos;s approval.
                </p>
                {approval === null || approval === "pending" ? (
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button type="button" className="btn btn-primary" onClick={() => setApproval("approved")}>
                      Approve
                    </button>
                    <button type="button" className="btn" onClick={() => setApproval("declined")}>
                      Decline
                    </button>
                  </div>
                ) : (
                  <p className="t-data mt-3">{approval === "approved" ? "Approved: action executed and logged for audit (simulated)." : "Declined: nothing executed; decision logged (simulated)."}</p>
                )}
              </div>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
