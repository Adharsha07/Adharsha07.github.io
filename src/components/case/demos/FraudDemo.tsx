"use client";

import { useEffect, useMemo, useState } from "react";
import { rng } from "@/lib/sphere";

/**
 * Fiserv: transaction risk scoring on synthetic data. The "model" is a hand-set logistic score over six behavioural
 * features (velocity, amount against the customer's usual, new device, cross-border, merchant risk, night time),
 * enough to show the threshold trade-off the business must choose. Nothing here is real data or a real model.
 */

type Tx = {
  id: string;
  amount: number;
  merchant: string;
  f: { velocity: number; amountRatio: number; newDevice: number; crossBorder: number; merchantRisk: number; night: number };
  fraud: boolean;
  score: number;
  contrib: { name: string; v: number }[];
};

const W = { velocity: 0.55, amountRatio: 0.9, newDevice: 1.4, crossBorder: 1.1, merchantRisk: 2.2, night: 0.7 };
const BIAS = -6.1;
const NAMES: Record<keyof typeof W, string> = {
  velocity: "Transactions in the last hour",
  amountRatio: "Amount vs usual spend",
  newDevice: "New device",
  crossBorder: "Cross-border",
  merchantRisk: "Merchant category risk",
  night: "Night-time",
};
const MERCHANTS = ["Grocery", "Fuel", "Electronics", "Travel", "Online gaming", "Pharmacy", "Restaurants", "Gift cards"];
const MRISK = [0.1, 0.15, 0.55, 0.45, 0.8, 0.1, 0.12, 0.9];

function makeData(): Tx[] {
  const r = rng(73);
  const out: Tx[] = [];
  for (let i = 0; i < 600; i++) {
    const fraud = r() < 0.05;
    // A third of fraud looks almost ordinary (one or two signals), and some legitimate activity looks unusual:
    // that overlap is what makes the threshold a business decision rather than a free win.
    const subtle = fraud && r() < 0.35;
    const odd = !fraud && r() < 0.06;
    const loud = fraud && !subtle;
    const m = Math.floor(r() * MERCHANTS.length);
    const mi = loud && r() < 0.6 ? (r() < 0.5 ? 4 : 7) : odd && r() < 0.5 ? 2 : m;
    const f = {
      velocity: loud ? 2 + Math.floor(r() * 6) : subtle || odd ? 1 + Math.floor(r() * 3) : Math.floor(r() * 3),
      amountRatio: loud ? 1.5 + r() * 3.5 : subtle || odd ? 0.9 + r() * 1.8 : 0.2 + r() * 1.6,
      newDevice: (loud ? r() < 0.6 : subtle || odd ? r() < 0.35 : r() < 0.06) ? 1 : 0,
      crossBorder: (loud ? r() < 0.45 : subtle || odd ? r() < 0.3 : r() < 0.05) ? 1 : 0,
      merchantRisk: MRISK[mi],
      night: (fraud ? r() < 0.5 : r() < 0.15) ? 1 : 0,
    };
    const contrib = (Object.keys(W) as (keyof typeof W)[]).map((k) => ({ name: NAMES[k], v: W[k] * f[k] }));
    const z = BIAS + contrib.reduce((s, c) => s + c.v, 0) + (r() - 0.5) * 2;
    out.push({
      id: `TX-${(40211 + i * 7).toString()}`,
      amount: Math.round((fraud ? 180 + r() * 1400 : 8 + r() * 220) * 100) / 100,
      merchant: MERCHANTS[mi],
      f,
      fraud,
      score: 1 / (1 + Math.exp(-z)),
      contrib: contrib.sort((p, q) => q.v - p.v),
    });
  }
  return out;
}

const BINS = 20;

export default function FraudDemo() {
  const data = useMemo(() => makeData(), []);
  const [th, setTh] = useState(0.5);
  const [cursor, setCursor] = useState(0);
  const [focus, setFocus] = useState<Tx | null>(null);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = setInterval(() => setCursor((c) => (c + 1) % data.length), 900);
    return () => clearInterval(id);
  }, [paused, data.length]);

  const m = useMemo(() => {
    let tp = 0;
    let fp = 0;
    let fn = 0;
    for (const t of data) {
      const flag = t.score >= th;
      if (flag && t.fraud) tp++;
      else if (flag) fp++;
      else if (t.fraud) fn++;
    }
    const frauds = tp + fn;
    return { tp, fp, fn, recall: frauds ? tp / frauds : 0, precision: tp + fp ? tp / (tp + fp) : 0, reviews: Math.round(((tp + fp) / data.length) * 1000) };
  }, [data, th]);

  const hist = useMemo(() => {
    const legit = new Array(BINS).fill(0);
    const fraud = new Array(BINS).fill(0);
    for (const t of data) (t.fraud ? fraud : legit)[Math.min(BINS - 1, Math.floor(t.score * BINS))]++;
    return { legit, fraud, lmax: Math.max(...legit), fmax: Math.max(...fraud) };
  }, [data]);

  const recent = Array.from({ length: 6 }, (_, k) => data[(cursor - k + data.length) % data.length]);
  const pct = (x: number) => `${Math.round(x * 100)}%`;

  return (
    <div className="grid gap-8 lg:grid-cols-12">
      <div className="lg:col-span-7">
        <label className="t-label flex items-center justify-between gap-4" htmlFor="fraud-th">
          Review threshold
          <span className="t-data text-paper">{th.toFixed(2)}</span>
        </label>
        <input id="fraud-th" type="range" min={0.05} max={0.95} step={0.01} value={th} onChange={(e) => setTh(Number(e.target.value))} className="demo-range mt-3 w-full" />
        <div className="demo-kpis mt-6">
          <div>
            <p className="t-label">Fraud caught</p>
            <p className="demo-kpi">{pct(m.recall)}</p>
            <p className="t-data text-paper-dim">{m.tp} of {m.tp + m.fn} fraud cases</p>
          </div>
          <div>
            <p className="t-label">Precision</p>
            <p className="demo-kpi">{pct(m.precision)}</p>
            <p className="t-data text-paper-dim">of flagged cases are fraud</p>
          </div>
          <div>
            <p className="t-label">Reviews</p>
            <p className="demo-kpi">{m.reviews}</p>
            <p className="t-data text-paper-dim">per 1,000 transactions</p>
          </div>
          <div>
            <p className="t-label">Missed fraud</p>
            <p className="demo-kpi">{m.fn}</p>
            <p className="t-data text-paper-dim">below the threshold</p>
          </div>
        </div>

        <figure className="mt-8">
          <figcaption className="flex flex-wrap items-center gap-x-5 gap-y-1 text-[13px] text-paper-dim">
            <span className="inline-flex items-center gap-2">
              <span className="demo-swatch" style={{ background: "var(--case-b)" }} aria-hidden /> Legitimate (above)
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="demo-swatch" style={{ background: "var(--case-a)" }} aria-hidden /> Fraud (below)
            </span>
            <span>Risk score distribution, each side scaled to its own maximum</span>
          </figcaption>
          <svg viewBox="0 0 640 190" className="mt-3 w-full" role="img" aria-label={`Score distribution with the threshold at ${th.toFixed(2)}: ${m.tp} fraud cases and ${m.fp} legitimate transactions are above it.`}>
            <line x1="0" y1="95" x2="640" y2="95" className="demo-axis" />
            {hist.legit.map((v, i) => (
              <rect key={`l${i}`} x={i * 32 + 3} width={26} y={95 - (v / hist.lmax) * 80} height={(v / hist.lmax) * 80} rx={3} fill="var(--case-b)" opacity={(i + 0.5) / BINS >= th ? 0.95 : 0.35} />
            ))}
            {hist.fraud.map((v, i) => (
              <rect key={`f${i}`} x={i * 32 + 3} width={26} y={97} height={(v / hist.fmax) * 80} rx={3} fill="var(--case-a)" opacity={(i + 0.5) / BINS >= th ? 0.95 : 0.35} />
            ))}
            <line x1={th * 640} x2={th * 640} y1={4} y2={186} className="demo-threshold" />
            <text x={th > 0.8 ? th * 640 - 6 : th * 640 + 6} y={14} className="demo-svg-label" textAnchor={th > 0.8 ? "end" : "start"}>
              review ≥ {th.toFixed(2)}
            </text>
          </svg>
        </figure>
      </div>

      <div className="lg:col-span-5">
        <div className="flex items-center justify-between gap-3">
          <p className="t-label">Live scoring</p>
          <button type="button" className="t-data demo-link" onClick={() => setPaused((p) => !p)} aria-pressed={paused}>
            {paused ? "Resume stream" : "Pause stream"}
          </button>
        </div>
        <ul className="mt-3 grid gap-2" aria-label="Recent transactions">
          {recent.map((t) => {
            const flag = t.score >= th;
            return (
              <li key={t.id}>
                <button type="button" className={`demo-tx ${flag ? "is-flag" : ""} ${focus?.id === t.id ? "is-on" : ""}`} onClick={() => { setFocus(t); setPaused(true); }}>
                  <span className="t-data">{t.id}</span>
                  <span className="flex-1 truncate">{t.merchant} · ${t.amount.toFixed(2)}</span>
                  <span className="demo-meter" aria-hidden>
                    <span style={{ width: `${t.score * 100}%` }} />
                  </span>
                  <span className="t-data w-[52px] text-right">{flag ? "review" : "approve"}</span>
                </button>
              </li>
            );
          })}
        </ul>
        <div className="demo-card mt-4" aria-live="polite">
          {focus ? (
            <>
              <p className="t-label case-accent-text">Why {focus.id} scored {focus.score.toFixed(2)}</p>
              <ul className="mt-3 grid gap-2">
                {focus.contrib.map((c) => (
                  <li key={c.name} className="grid grid-cols-[1fr_96px] items-center gap-3 text-[14px]">
                    <span>{c.name}</span>
                    <span className="demo-meter" aria-label={`contribution ${c.v.toFixed(2)}`}>
                      <span style={{ width: `${Math.min(100, (c.v / 3) * 100)}%` }} />
                    </span>
                  </li>
                ))}
              </ul>
              <p className="t-data mt-3 text-paper-dim">Feature contributions to the score (illustrative, in the spirit of SHAP explanations).</p>
            </>
          ) : (
            <p className="text-[15px] text-paper-dim">Select a transaction to see which behaviour pushed its score up.</p>
          )}
        </div>
      </div>
    </div>
  );
}
