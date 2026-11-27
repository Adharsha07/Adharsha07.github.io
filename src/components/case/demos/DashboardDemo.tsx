"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { rng } from "@/lib/sphere";

/**
 * Apollo: a hospital operations dashboard on a fictional hospital's synthetic records. The raw feed carries the data
 * problems the real work had to handle (duplicates, incomplete rows, inconsistent department names); the validation
 * switch shows the same report with and without the cleaning step.
 */

const DEPTS = ["Cardiology", "Orthopaedics", "General Medicine", "Oncology", "Paediatrics", "Neurology"];
const ALIAS: Record<string, string> = { Cardiology: "Cardio", Orthopaedics: "Ortho", "General Medicine": "Gen Med" };
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun"];
const BEDS: Record<string, number> = { Cardiology: 60, Orthopaedics: 45, "General Medicine": 90, Oncology: 50, Paediatrics: 40, Neurology: 35 };

type Row = { month: number; dept: string | null; appts: number; noShows: number; occupied: number; billingDays: number };

function makeRaw(): Row[] {
  const r = rng(91);
  const rows: Row[] = [];
  for (let m = 0; m < MONTHS.length; m++)
    for (const d of DEPTS)
      for (let week = 0; week < 4; week++) {
        const appts = Math.round((BEDS[d] * 4 + r() * 60) * (1 + 0.06 * Math.sin(m + DEPTS.indexOf(d))));
        const row: Row = {
          month: m,
          dept: r() < 0.06 && ALIAS[d] ? ALIAS[d] : d, // inconsistent source naming
          appts,
          noShows: Math.round(appts * (0.06 + r() * 0.08)),
          occupied: Math.round(BEDS[d] * (0.68 + 0.18 * Math.sin(m * 0.9 + DEPTS.indexOf(d)) * 0.5 + r() * 0.12)),
          billingDays: 3 + r() * 4 + (m < 2 ? 1.5 : 0),
        };
        if (r() < 0.025) row.dept = null; // incomplete record
        rows.push(row);
        if (r() < 0.05) rows.push({ ...row }); // duplicate load
      }
  return rows;
}

function validate(raw: Row[]) {
  const seen = new Set<string>();
  let dup = 0;
  let incomplete = 0;
  let remapped = 0;
  const out: Row[] = [];
  for (const row of raw) {
    if (!row.dept) {
      incomplete++;
      continue;
    }
    const key = JSON.stringify(row);
    if (seen.has(key)) {
      dup++;
      continue;
    }
    seen.add(key);
    const canonical = Object.entries(ALIAS).find(([, a]) => a === row.dept)?.[0];
    if (canonical) remapped++;
    out.push({ ...row, dept: canonical ?? row.dept });
  }
  return { rows: out, dup, incomplete, remapped };
}

const REFRESH = ["Extract", "Transform", "Validate", "Load", "Refresh reports"];

export default function DashboardDemo() {
  const raw = useMemo(() => makeRaw(), []);
  const clean = useMemo(() => validate(raw), [raw]);
  const [validated, setValidated] = useState(true);
  const [dept, setDept] = useState<string>("All");
  const [table, setTable] = useState(false);
  const [refresh, setRefresh] = useState(-1);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const rows = validated ? clean.rows : raw.filter((r) => r.dept);
  const shown = dept === "All" ? rows : rows.filter((r) => r.dept === dept);
  const sum = (rs: Row[], k: "appts" | "noShows" | "occupied") => rs.reduce((s, r) => s + r[k], 0);
  const depts = [...new Set(rows.map((r) => r.dept as string))];
  const occupancy = (rs: Row[]) => {
    const beds = rs.reduce((s, r) => s + (BEDS[r.dept as string] ?? BEDS[Object.entries(ALIAS).find(([, a]) => a === r.dept)?.[0] ?? ""] ?? 40), 0);
    return beds ? sum(rs, "occupied") / beds : 0;
  };
  const kpi = {
    appts: sum(shown, "appts"),
    noShow: sum(shown, "appts") ? sum(shown, "noShows") / sum(shown, "appts") : 0,
    occ: occupancy(shown),
    billing: shown.length ? shown.reduce((s, r) => s + r.billingDays, 0) / shown.length : 0,
  };
  const trend = MONTHS.map((_, m) => occupancy(shown.filter((r) => r.month === m)));
  const byDept = depts.map((d) => ({ d, v: sum(rows.filter((r) => r.dept === d), "appts") })).sort((a, b) => b.v - a.v);
  const maxDept = Math.max(...byDept.map((x) => x.v));

  const runRefresh = () => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (timer.current) clearTimeout(timer.current);
    if (reduce) return setRefresh(REFRESH.length);
    const step = (k: number) => {
      setRefresh(k);
      if (k < REFRESH.length) timer.current = setTimeout(() => step(k + 1), 550);
    };
    step(0);
  };

  const TW = 320;
  const TH = 120;
  const tx = (i: number) => 24 + (i / (MONTHS.length - 1)) * (TW - 40);
  const tlo = Math.min(...trend) - 0.05;
  const thi = Math.max(...trend) + 0.05;
  const ty = (v: number) => 10 + (1 - (v - tlo) / (thi - tlo)) * (TH - 30);

  return (
    <div className="grid gap-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="demo-seg" role="radiogroup" aria-label="Data">
          {[
            ["Validated data", true],
            ["Raw feed", false],
          ].map(([l, v]) => (
            <button key={l as string} type="button" role="radio" aria-checked={validated === v} className={validated === v ? "is-on" : ""} onClick={() => setValidated(v as boolean)}>
              {l as string}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <label className="t-data flex items-center gap-2">
            Department
            <select value={dept} onChange={(e) => setDept(e.target.value)} className="demo-select">
              <option>All</option>
              {depts.map((d) => (
                <option key={d}>{d}</option>
              ))}
            </select>
          </label>
          <button type="button" className="btn" onClick={runRefresh}>
            Run scheduled refresh
          </button>
        </div>
      </div>

      <ol className="demo-pipe is-compact" aria-label="Refresh pipeline">
        {REFRESH.map((s, k) => (
          <li key={s} className={refresh === k ? "is-active" : refresh > k ? "is-done" : ""}>
            <span className="demo-pipe-node" aria-hidden />
            <span className="block text-[13px] text-paper">{s}</span>
          </li>
        ))}
      </ol>

      <div className="demo-kpis is-4">
        <div>
          <p className="t-label">Appointments</p>
          <p className="demo-kpi">{kpi.appts.toLocaleString("en-US")}</p>
          <p className="t-data text-paper-dim">{dept === "All" ? "all departments" : dept}, 6 months</p>
        </div>
        <div>
          <p className="t-label">No-show rate</p>
          <p className="demo-kpi">{(kpi.noShow * 100).toFixed(1)}%</p>
          <p className="t-data text-paper-dim">missed appointments</p>
        </div>
        <div>
          <p className="t-label">Bed occupancy</p>
          <p className="demo-kpi">{Math.round(kpi.occ * 100)}%</p>
          <p className="t-data text-paper-dim">average, weekly snapshots</p>
        </div>
        <div>
          <p className="t-label">Billing turnaround</p>
          <p className="demo-kpi">{kpi.billing.toFixed(1)} d</p>
          <p className="t-data text-paper-dim">average days to bill</p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <figure className="demo-card lg:col-span-5">
          <figcaption className="t-label">Bed occupancy by month</figcaption>
          <svg viewBox={`0 0 ${TW} ${TH}`} className="mt-3 w-full" role="img" aria-label={`Occupancy from ${Math.round(trend[0] * 100)}% in January to ${Math.round(trend[5] * 100)}% in June.`}>
            <path d={trend.map((v, i) => `${i ? "L" : "M"}${tx(i)},${ty(v)}`).join("")} fill="none" stroke="var(--case-a)" strokeWidth={2} />
            {trend.map((v, i) => (
              <g key={i}>
                <circle cx={tx(i)} cy={ty(v)} r={3.5} fill="var(--case-a)" />
                <text x={tx(i)} y={TH - 6} textAnchor="middle" className="demo-svg-label">
                  {MONTHS[i]}
                </text>
                {(i === 0 || i === trend.length - 1) && (
                  <text x={tx(i)} y={ty(v) - 8} textAnchor="middle" className="demo-svg-label">
                    {Math.round(v * 100)}%
                  </text>
                )}
              </g>
            ))}
          </svg>
        </figure>

        <figure className="demo-card lg:col-span-7">
          <div className="flex items-center justify-between gap-3">
            <figcaption className="t-label">Appointments by department</figcaption>
            <button type="button" className="t-data demo-link" onClick={() => setTable((x) => !x)} aria-pressed={table}>
              {table ? "Show chart" : "Show table"}
            </button>
          </div>
          {table ? (
            <table className="demo-table mt-3 w-full">
              <thead>
                <tr>
                  <th scope="col">Department</th>
                  <th scope="col" className="text-right">Appointments</th>
                </tr>
              </thead>
              <tbody>
                {byDept.map((x) => (
                  <tr key={x.d}>
                    <th scope="row">{x.d}</th>
                    <td className="text-right">{x.v.toLocaleString("en-US")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <ul className="mt-3 grid gap-2" aria-label="Appointments by department">
              {byDept.map((x) => (
                <li key={x.d} className={`demo-bar ${!DEPTS.includes(x.d) ? "is-bad" : ""} ${dept === x.d ? "is-on" : ""}`}>
                  <span className="truncate text-[14px]">{x.d}</span>
                  <span className="demo-bar-track" aria-hidden>
                    <span style={{ width: `${(x.v / maxDept) * 100}%` }} />
                  </span>
                  <span className="t-data text-right">{x.v.toLocaleString("en-US")}</span>
                </li>
              ))}
            </ul>
          )}
          {!validated && byDept.some((x) => !DEPTS.includes(x.d)) && (
            <p className="t-data mt-3 text-paper-dim">Unmapped names (“Cardio”, “Ortho”, “Gen Med”) split departments in two, and duplicate loads inflate the totals.</p>
          )}
        </figure>
      </div>

      <div className="demo-card">
        <p className="t-label case-accent-text">Data quality · last load</p>
        <dl className="demo-dq mt-3">
          <div>
            <dt>Rows received</dt>
            <dd>{raw.length}</dd>
          </div>
          <div>
            <dt>Duplicates removed</dt>
            <dd>{clean.dup}</dd>
          </div>
          <div>
            <dt>Incomplete rows held back</dt>
            <dd>{clean.incomplete}</dd>
          </div>
          <div>
            <dt>Department names remapped</dt>
            <dd>{clean.remapped}</dd>
          </div>
        </dl>
      </div>
    </div>
  );
}
