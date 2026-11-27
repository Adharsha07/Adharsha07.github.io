"use client";

import { useEffect, useRef, useState } from "react";
import { rng } from "@/lib/sphere";

/**
 * LA County: a public-service data pipeline and API, simulated on synthetic service requests. Records pass event
 * ingestion, metadata-driven mapping, a quality gate, processing and storage; the API serves what passed.
 */

type Rec = { id: string; district: number | null; service: string; opened: string; priority?: string };
type Stage = "ingest" | "map" | "gate" | "process" | "store";
const STAGES: { id: Stage; label: string; tech: string }[] = [
  { id: "ingest", label: "Event ingestion", tech: "Event Hubs" },
  { id: "map", label: "Metadata mapping", tech: "Config-driven" },
  { id: "gate", label: "Quality gate", tech: "Schema · reconciliation" },
  { id: "process", label: "Processing", tech: "Databricks · PySpark" },
  { id: "store", label: "Storage", tech: "Synapse · Blob" },
];
const SERVICES = ["Pothole repair", "Streetlight outage", "Graffiti removal", "Bulky item pickup"];

export default function PipelineDemo() {
  const seed = useRef(5);
  const [schemaChange, setSchemaChange] = useState(false);
  const [badRecords, setBadRecords] = useState(true);
  const [stage, setStage] = useState(-1);
  const [batch, setBatch] = useState<Rec[]>([]);
  const [stored, setStored] = useState<Rec[]>([]);
  const [quarantine, setQuarantine] = useState<{ rec: Rec; reason: string }[]>([]);
  const [log, setLog] = useState<string[]>([]);
  const [district, setDistrict] = useState(3);
  const [token, setToken] = useState(true);
  const [resp, setResp] = useState<{ status: number; ms: number; cache: string; body: string } | null>(null);
  const cache = useRef(new Map<string, string>());
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const send = () => {
    const r = rng(seed.current++ * 97);
    const recs: Rec[] = Array.from({ length: 12 }, (_, i) => ({
      id: `SR-${2000 + seed.current * 12 + i}`,
      district: badRecords && (i === 3 || i === 9) ? null : 1 + Math.floor(r() * 5),
      service: SERVICES[Math.floor(r() * SERVICES.length)],
      opened: `2021-0${1 + Math.floor(r() * 9)}-${String(1 + Math.floor(r() * 28)).padStart(2, "0")}`,
      ...(schemaChange ? { priority: r() < 0.3 ? "high" : "normal" } : {}),
    }));
    setBatch(recs);
    setResp(null);
    cache.current.clear();
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const lines: string[] = [];
    const steps: (() => void)[] = [
      () => lines.push(`ingest: received ${recs.length} events`),
      () => lines.push(schemaChange ? "map: new source field `priority` mapped as optional column (config change, no code change)" : "map: source columns match the registered mapping"),
      () => {
        const bad = recs.filter((x) => x.district === null);
        lines.push(bad.length ? `gate: ${bad.length} quarantined (missing district), ${recs.length - bad.length} passed` : `gate: all ${recs.length} passed schema and reconciliation checks`);
        setQuarantine((q) => [...bad.map((rec) => ({ rec, reason: "missing required field: district" })), ...q].slice(0, 6));
      },
      () => lines.push("process: standardised dates and service categories"),
      () => {
        const ok = recs.filter((x) => x.district !== null);
        lines.push(`store: wrote ${ok.length} rows to the curated table`);
        setStored((s) => [...ok, ...s].slice(0, 120));
      },
    ];
    const run = (k: number) => {
      steps[k]();
      setStage(k);
      setLog([...lines]);
      if (k < steps.length - 1) {
        if (reduce) run(k + 1);
        else timer.current = setTimeout(() => run(k + 1), 650);
      }
    };
    if (timer.current) clearTimeout(timer.current);
    run(0);
  };

  const call = () => {
    const key = `d${district}`;
    if (!token) {
      setResp({ status: 401, ms: 4, cache: "n/a", body: JSON.stringify({ error: "unauthorized", detail: "missing or invalid bearer token" }, null, 2) });
      return;
    }
    const hit = cache.current.get(key);
    if (hit) {
      setResp({ status: 200, ms: 6, cache: "hit", body: hit });
      return;
    }
    const rows = stored.filter((s) => s.district === district).slice(0, 4);
    const body = JSON.stringify(
      {
        district,
        count: stored.filter((s) => s.district === district).length,
        items: rows.map(({ id, service, opened, priority }) => ({ id, service, opened, ...(priority ? { priority } : {}) })),
        next: null,
      },
      null,
      2,
    );
    cache.current.set(key, body);
    setResp({ status: 200, ms: 38, cache: "miss", body });
  };

  return (
    <div className="grid gap-8">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <label className="demo-check">
          <input type="checkbox" checked={schemaChange} onChange={(e) => setSchemaChange(e.target.checked)} />
          Source adds a new field (schema change)
        </label>
        <label className="demo-check">
          <input type="checkbox" checked={badRecords} onChange={(e) => setBadRecords(e.target.checked)} />
          Include incomplete records
        </label>
        <button type="button" className="btn btn-primary" onClick={send}>
          Send a batch of 12 records
        </button>
      </div>

      <ol className="demo-pipe" aria-label="Pipeline stages">
        {STAGES.map((s, k) => (
          <li key={s.id} className={stage === k ? "is-active" : stage > k ? "is-done" : ""}>
            <span className="demo-pipe-node" aria-hidden />
            <span className="block text-[14px] text-paper">{s.label}</span>
            <span className="t-data text-paper-dim">{s.tech}</span>
          </li>
        ))}
      </ol>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="demo-card">
          <p className="t-label case-accent-text">Run log</p>
          <ul className="mt-3 grid gap-1.5 font-mono text-[12.5px]" aria-live="polite">
            {log.length ? log.map((l) => <li key={l}>{l}</li>) : <li className="text-paper-dim">No batch sent yet.</li>}
          </ul>
          {quarantine.length > 0 && (
            <>
              <p className="t-label mt-5">Quarantined for reconciliation</p>
              <ul className="mt-2 grid gap-1 font-mono text-[12.5px] text-paper-dim">
                {quarantine.map((q) => (
                  <li key={q.rec.id}>
                    {q.rec.id}: {q.reason}
                  </li>
                ))}
              </ul>
            </>
          )}
          <p className="t-data mt-5 text-paper-dim">
            Curated rows: {stored.length}
            {batch.length ? ` · last batch ${batch.length}` : ""}
          </p>
        </div>

        <div className="demo-card">
          <p className="t-label case-accent-text">Call the API</p>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <label className="t-data flex items-center gap-2">
              district
              <select value={district} onChange={(e) => setDistrict(Number(e.target.value))} className="demo-select">
                {[1, 2, 3, 4, 5].map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </label>
            <label className="demo-check">
              <input type="checkbox" checked={token} onChange={(e) => setToken(e.target.checked)} />
              Send a valid token
            </label>
            <button type="button" className="btn" onClick={call}>
              GET /v1/requests
            </button>
          </div>
          <pre className="demo-code mt-4" aria-live="polite">
            {resp
              ? `HTTP ${resp.status} · ${resp.ms} ms · cache ${resp.cache}\n${resp.body}`
              : `GET /v1/requests?district=${district}\nAuthorization: Bearer ${token ? "<token>" : "(none)"}\n\nSend a batch first, then call the API.`}
          </pre>
        </div>
      </div>
    </div>
  );
}
