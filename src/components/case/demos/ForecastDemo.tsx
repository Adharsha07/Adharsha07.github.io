"use client";

import { useMemo, useState } from "react";
import { rng } from "@/lib/sphere";

/**
 * UPS: weekly package-volume forecasting and capacity planning on synthetic regional data. The forecast is a real
 * additive Holt-Winters model computed in the browser (fixed smoothing parameters), backtested on the last 13
 * weeks of history; the scenario controls then compare it with capacity.
 */

const SEASON = 52;
const N = SEASON * 3 - 10; // history ends ten weeks before the year's end, so the horizon crosses peak season
const H = 13;
const REGIONS = [
  { id: "north", label: "North", base: 118, trend: 0.08, amp: 14, peak: 46, seed: 3 },
  { id: "central", label: "Central", base: 164, trend: 0.14, amp: 18, peak: 58, seed: 7 },
  { id: "south", label: "South", base: 96, trend: 0.05, amp: 10, peak: 34, seed: 11 },
];

function makeSeries(reg: (typeof REGIONS)[number]) {
  const r = rng(reg.seed);
  return Array.from({ length: N }, (_, t) => {
    const w = t % SEASON;
    const peak = w >= 45 && w <= 51 ? reg.peak * Math.sin(((w - 44) / 8) * Math.PI) : 0;
    return reg.base + reg.trend * t + reg.amp * Math.sin((w / SEASON) * 2 * Math.PI - 1.4) + peak + (r() - 0.5) * reg.amp * 0.5;
  });
}

function holtWinters(y: number[], a = 0.35, b = 0.02, g = 0.3) {
  const m = SEASON;
  const mean = (xs: number[]) => xs.reduce((s, x) => s + x, 0) / xs.length;
  let L = mean(y.slice(0, m));
  let T = (mean(y.slice(m, 2 * m)) - L) / m;
  const S = y.slice(0, m).map((v) => v - L);
  const resid: number[] = [];
  for (let t = m; t < y.length; t++) {
    const s = S[t % m];
    const fit = L + T + s;
    resid.push(y[t] - fit);
    const L1 = a * (y[t] - s) + (1 - a) * (L + T);
    T = b * (L1 - L) + (1 - b) * T;
    S[t % m] = g * (y[t] - L1) + (1 - g) * s;
    L = L1;
  }
  const sd = Math.sqrt(resid.reduce((s, e) => s + e * e, 0) / resid.length);
  const forecast = (h: number) => Array.from({ length: h }, (_, k) => L + (k + 1) * T + S[(y.length + k) % m]);
  return { forecast, sd };
}

export default function ForecastDemo() {
  const [ri, setRi] = useState(0);
  const reg = REGIONS[ri];
  const y = useMemo(() => makeSeries(reg), [reg]);
  const model = useMemo(() => {
    const full = holtWinters(y);
    const train = holtWinters(y.slice(0, N - H));
    const back = train.forecast(H);
    const actual = y.slice(N - H);
    const mape = (actual.reduce((s, v, k) => s + Math.abs(v - back[k]) / v, 0) / H) * 100;
    return { fc: full.forecast(H), sd: full.sd, back, mape };
  }, [y]);
  const meanRecent = y.slice(-SEASON).reduce((s, v) => s + v, 0) / SEASON;
  const [capPct, setCapPct] = useState(112);
  const [uplift, setUplift] = useState(0);
  const [showBack, setShowBack] = useState(false);
  const [hover, setHover] = useState<number | null>(null);

  const capacity = (meanRecent * capPct) / 100;
  const fc = model.fc.map((v, k) => {
    const w = (N + k) % SEASON;
    return w >= 45 && w <= 51 ? v * (1 + uplift / 100) : v;
  });
  const over = fc.map((v) => v - capacity);
  const weeksOver = over.filter((d) => d > 0).length;
  const shortfall = Math.max(0, ...over);
  const peakK = fc.indexOf(Math.max(...fc));

  // chart: last 52 weeks of history plus the 13-week forecast
  const hist = y.slice(-SEASON);
  const all = [...hist, ...fc];
  const lo = Math.min(...all, capacity) * 0.92;
  const hi = Math.max(...fc.map((v, k) => v + 1.28 * model.sd * Math.sqrt(1 + k * 0.15)), ...hist, capacity) * 1.03;
  const VW = 640;
  const VH = 260;
  const PADL = 40;
  const X = (i: number) => PADL + (i / (SEASON + H - 1)) * (VW - PADL - 8);
  const Yv = (v: number) => 12 + (1 - (v - lo) / (hi - lo)) * (VH - 36);
  const line = (pts: [number, number][]) => pts.map(([x, yy], i) => `${i ? "L" : "M"}${x.toFixed(1)},${yy.toFixed(1)}`).join("");
  const band = [
    ...fc.map((v, k) => [X(SEASON + k), Yv(v + 1.28 * model.sd * Math.sqrt(1 + k * 0.15))] as [number, number]),
    ...fc.map((v, k) => [X(SEASON + k), Yv(v - 1.28 * model.sd * Math.sqrt(1 + k * 0.15))] as [number, number]).reverse(),
  ];
  const weekLabel = (i: number) => (i < SEASON ? `Week ${i - SEASON + 1}` : `Forecast week ${i - SEASON + 1}`);
  const valueAt = (i: number) => (i < SEASON ? hist[i] : fc[i - SEASON]);
  const ticks = [lo, (lo + hi) / 2, hi];

  return (
    <div className="grid gap-8 lg:grid-cols-12">
      <div className="lg:col-span-4 grid content-start gap-6">
        <div>
          <p className="t-label mb-3">Region</p>
          <div className="demo-seg" role="radiogroup" aria-label="Region">
            {REGIONS.map((x, i) => (
              <button key={x.id} type="button" role="radio" aria-checked={ri === i} className={ri === i ? "is-on" : ""} onClick={() => setRi(i)}>
                {x.label}
              </button>
            ))}
          </div>
        </div>
        <div>
          <label className="t-label flex justify-between" htmlFor="cap">
            Weekly capacity <span className="t-data text-paper">{capPct}% of last year&apos;s average</span>
          </label>
          <input id="cap" type="range" min={90} max={150} value={capPct} onChange={(e) => setCapPct(Number(e.target.value))} className="demo-range mt-3 w-full" />
        </div>
        <div>
          <label className="t-label flex justify-between" htmlFor="uplift">
            Peak-season scenario <span className="t-data text-paper">+{uplift}%</span>
          </label>
          <input id="uplift" type="range" min={0} max={25} value={uplift} onChange={(e) => setUplift(Number(e.target.value))} className="demo-range mt-3 w-full" />
        </div>
        <label className="demo-check">
          <input type="checkbox" checked={showBack} onChange={(e) => setShowBack(e.target.checked)} />
          Show the backtest on held-out weeks
        </label>
        <div className="demo-kpis is-2">
          <div>
            <p className="t-label">Backtest error</p>
            <p className="demo-kpi">{model.mape.toFixed(1)}%</p>
            <p className="t-data text-paper-dim">MAPE, last 13 weeks</p>
          </div>
          <div>
            <p className="t-label">Weeks over capacity</p>
            <p className="demo-kpi">{weeksOver}</p>
            <p className="t-data text-paper-dim">of the next {H}</p>
          </div>
          <div>
            <p className="t-label">Largest shortfall</p>
            <p className="demo-kpi">{Math.round(shortfall)}k</p>
            <p className="t-data text-paper-dim">packages in one week</p>
          </div>
          <div>
            <p className="t-label">Peak week</p>
            <p className="demo-kpi">+{peakK + 1}</p>
            <p className="t-data text-paper-dim">{Math.round(fc[peakK])}k packages</p>
          </div>
        </div>
      </div>

      <figure className="lg:col-span-8">
        <figcaption className="flex flex-wrap items-center gap-x-5 gap-y-1 text-[13px] text-paper-dim">
          <span className="inline-flex items-center gap-2"><span className="demo-swatch" style={{ background: "var(--paper)" }} aria-hidden /> History</span>
          <span className="inline-flex items-center gap-2"><span className="demo-swatch" style={{ background: "var(--case-a)" }} aria-hidden /> Forecast and 80% interval</span>
          <span className="inline-flex items-center gap-2"><span className="demo-swatch is-line" aria-hidden /> Capacity</span>
          {showBack && <span className="inline-flex items-center gap-2"><span className="demo-swatch" style={{ background: "var(--case-b)" }} aria-hidden /> Backtest</span>}
          <span>Weekly packages, thousands</span>
        </figcaption>
        <svg
          viewBox={`0 0 ${VW} ${VH}`}
          className="mt-3 w-full touch-none"
          role="img"
          aria-label={`${reg.label} region: ${weeksOver} of the next ${H} forecast weeks exceed capacity; peak forecast ${Math.round(fc[peakK])} thousand packages in week ${peakK + 1}.`}
          onPointerMove={(e) => {
            const box = (e.currentTarget as SVGSVGElement).getBoundingClientRect();
            const x = ((e.clientX - box.left) / box.width) * VW;
            setHover(Math.max(0, Math.min(SEASON + H - 1, Math.round(((x - PADL) / (VW - PADL - 8)) * (SEASON + H - 1)))));
          }}
          onPointerLeave={() => setHover(null)}
        >
          {ticks.map((v) => (
            <g key={v}>
              <line x1={PADL} x2={VW - 8} y1={Yv(v)} y2={Yv(v)} className="demo-grid" />
              <text x={PADL - 6} y={Yv(v) + 4} textAnchor="end" className="demo-svg-label">
                {Math.round(v)}
              </text>
            </g>
          ))}
          <path d={line(band) + "Z"} fill="var(--case-a)" opacity={0.16} />
          {over.map((d, k) => d > 0 && <rect key={k} x={X(SEASON + k) - 4} width={8} y={Yv(fc[k])} height={Math.max(1, Yv(capacity) - Yv(fc[k]))} fill="var(--case-a)" opacity={0.35} />)}
          <path d={line(hist.map((v, i) => [X(i), Yv(v)]))} fill="none" stroke="var(--paper)" strokeOpacity={0.75} strokeWidth={1.6} />
          <path d={line([[X(SEASON - 1), Yv(hist[SEASON - 1])], ...fc.map((v, k) => [X(SEASON + k), Yv(v)] as [number, number])])} fill="none" stroke="var(--case-a)" strokeWidth={2} strokeDasharray="5 4" />
          {showBack && <path d={line(model.back.map((v, k) => [X(SEASON - H + k), Yv(v)]))} fill="none" stroke="var(--case-b)" strokeWidth={2} />}
          <line x1={PADL} x2={VW - 8} y1={Yv(capacity)} y2={Yv(capacity)} className="demo-cap" />
          <line x1={X(SEASON - 0.5)} x2={X(SEASON - 0.5)} y1={8} y2={VH - 22} className="demo-grid" strokeDasharray="2 3" />
          <text x={X(SEASON - 0.5) + 4} y={VH - 8} className="demo-svg-label">forecast →</text>
          {hover !== null && (
            <g>
              <line x1={X(hover)} x2={X(hover)} y1={8} y2={VH - 22} className="demo-cross" />
              <circle cx={X(hover)} cy={Yv(valueAt(hover))} r={4} fill={hover < SEASON ? "var(--paper)" : "var(--case-a)"} />
              <text x={Math.min(VW - 120, X(hover) + 8)} y={22} className="demo-svg-tip">
                {weekLabel(hover)}: {Math.round(valueAt(hover))}k
              </text>
            </g>
          )}
        </svg>
        <p className="t-data mt-2 text-paper-dim">Additive Holt-Winters (α 0.35, β 0.02, γ 0.3, 52-week season); interval widens with the horizon.</p>
      </figure>
    </div>
  );
}
