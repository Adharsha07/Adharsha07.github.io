"use client";

import { useState } from "react";
import type { Role } from "@/content/profile";
import { ArrowRight } from "./Icons";

const T0 = 2014;
const T1 = 2027;
const pct = (y: number) => ((y - T0) / (T1 - T0)) * 100;
const YEARS = [2014, 2016, 2018, 2020, 2022, 2024, 2026];

export default function Timeline({ roles }: { roles: Role[] }) {
  const ordered = [...roles].sort((a, b) => a.startY - b.startY);
  const [selected, setSelected] = useState(roles.find((r) => r.current)?.id ?? roles[0].id);
  const role = roles.find((r) => r.id === selected)!;

  return (
    <div>
      {/* Axis plot (tablet and up). Each role is a vector along time; the selected one carries the signal. */}
      <div className="relative mt-10 hidden h-[188px] border-t border-rule md:block" role="tablist" aria-label="Roles by date">
        {YEARS.map((y) => (
          <div key={y} className="t-data absolute top-0 -translate-x-1/2 pt-3 text-paper-dim" style={{ left: `${pct(y)}%` }}>
            <span className="absolute top-0 left-1/2 h-2 w-px bg-rule" aria-hidden />
            {y}
          </div>
        ))}
        {ordered.map((r, i) => {
          const on = r.id === selected;
          return (
            <button
              key={r.id}
              type="button"
              role="tab"
              id={`tab-${r.id}`}
              aria-selected={on}
              aria-controls="role-panel"
              onClick={() => setSelected(r.id)}
              className="group absolute text-left"
              style={{ left: `${pct(r.startY)}%`, width: `${pct(r.endY) - pct(r.startY)}%`, top: 56 + (i % 3) * 42 }}
            >
              <span
                className={`block h-0.5 transition-colors duration-300 ${on ? "bg-signal" : "bg-paper/70 group-hover:bg-paper"}`}
                aria-hidden
              />
              {r.current && <span className="absolute -top-[3px] -right-1 size-2 bg-signal" aria-hidden />}
              <span className={`t-data mt-2 block truncate pr-2 ${on ? "text-paper" : "text-paper-dim group-hover:text-paper"}`}>
                {r.org}
              </span>
            </button>
          );
        })}
      </div>

      {/* Compact list (mobile) */}
      <div className="mt-8 grid gap-1 md:hidden" role="tablist" aria-label="Roles">
        {[...ordered].reverse().map((r) => {
          const on = r.id === selected;
          return (
            <button
              key={r.id}
              type="button"
              role="tab"
              aria-selected={on}
              aria-controls="role-panel"
              onClick={() => setSelected(r.id)}
              className={`flex min-h-11 items-baseline justify-between gap-3 border-l-2 py-2 pl-3 text-left ${on ? "border-signal" : "border-rule"}`}
            >
              <span className={`t-data ${on ? "text-paper" : "text-paper-dim"}`}>{r.org}</span>
              <span className="t-data text-paper-dim">
                {r.start.slice(-4)}–{r.end === "Present" ? "now" : r.end.slice(-4)}
              </span>
            </button>
          );
        })}
      </div>

      <div id="role-panel" role="tabpanel" aria-live="polite" className="mt-10 grid gap-8 border-t border-rule pt-8 md:grid-cols-12">
        <div className="md:col-span-4">
          <p className="t-label">
            {role.start} – {role.end} · {role.domain}
          </p>
          <h3 className="t-heading mt-3">{role.org}</h3>
          <p className="mt-2 text-paper-dim">
            {role.title}
            <br />
            {role.place}
          </p>
        </div>
        <div className="md:col-span-8">
          <ul className="grid gap-4">
            {role.highlights.map((h) => (
              <li key={h} className="grid grid-cols-[20px_1fr] gap-2">
                <ArrowRight className="mt-1.5 text-signal" />
                <span className="max-w-[64ch]">{h}</span>
              </li>
            ))}
          </ul>
          <ul className="mt-6 flex flex-wrap gap-x-4 gap-y-1" aria-label="Stack">
            {role.stack.map((s) => (
              <li key={s} className="t-data text-paper-dim">
                {s}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
