"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { caseByRole } from "@/content/caseStudies";
import type { Role } from "@/content/profile";
import { ArrowRight } from "./Icons";
import SphereBadge from "./SphereBadge";

const T0 = 2014;
const T1 = 2027;
const pct = (y: number) => ((y - T0) / (T1 - T0)) * 100;
const YEARS = [2014, 2016, 2018, 2020, 2022, 2024, 2026];

export default function Timeline({ roles }: { roles: Role[] }) {
  const ordered = [...roles].sort((a, b) => a.startY - b.startY);
  const current = ordered.find((r) => r.current) ?? ordered[ordered.length - 1];
  const [selected, setSelected] = useState(current.id);
  const role = roles.find((r) => r.id === selected)!;
  const root = useRef<HTMLDivElement>(null);

  // The timeline draws itself the first time it scrolls into view (CSS does the motion; see .tl in globals.css).
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          el.classList.add("is-in");
          io.disconnect();
        }
      },
      { threshold: 0.25 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div ref={root} className="tl" style={{ "--now": `${pct(current.endY)}%` } as React.CSSProperties}>
      {/* Axis plot (tablet and up). Each role is a vector along time; the selected one carries the signal. */}
      <div className="relative mt-10 hidden h-[188px] md:block" role="tablist" aria-label="Roles by date">
        <span className="tl-axis" aria-hidden />
        <span className="tl-playhead" aria-hidden />
        {YEARS.map((y, i) => (
          <div
            key={y}
            className="tl-year t-data absolute top-0 -translate-x-1/2 pt-3 text-paper-dim"
            style={{ left: `${pct(y)}%`, transitionDelay: `${250 + i * 70}ms` }}
          >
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
                className={`tl-bar-line block h-0.5 ${on ? "on bg-signal" : "bg-paper/70 group-hover:bg-paper"}`}
                style={{ transitionDelay: `${500 + i * 170}ms` }}
                aria-hidden
              />
              {r.current && <SphereBadge className="tl-now-sphere absolute -top-[24px] -right-[24px] size-[48px]" count={80} seed={9} spin={1.1} glow={0.4} dotScale={1.5} />}
              <span
                className={`tl-bar-label t-data mt-2 block truncate pr-2 ${on ? "text-paper" : "text-paper-dim group-hover:text-paper"}`}
                style={{ transitionDelay: `${700 + i * 170}ms` }}
              >
                {r.org}
              </span>
            </button>
          );
        })}
      </div>

      {/* Compact list (mobile) */}
      <div className="mt-8 grid gap-1 md:hidden" role="tablist" aria-label="Roles">
        {[...ordered].reverse().map((r, i) => {
          const on = r.id === selected;
          return (
            <button
              key={r.id}
              type="button"
              role="tab"
              aria-selected={on}
              aria-controls="role-panel"
              onClick={() => setSelected(r.id)}
              className={`tl-item flex min-h-11 items-baseline justify-between gap-3 border-l-2 py-2 pl-3 text-left ${on ? "border-signal" : "border-rule"}`}
              style={{ transitionDelay: `${150 + i * 90}ms` }}
            >
              <span className={`t-data ${on ? "text-paper" : "text-paper-dim"}`}>{r.org}</span>
              <span className="t-data text-paper-dim">
                {r.start.slice(-4)}–{r.end === "Present" ? "now" : r.end.slice(-4)}
              </span>
            </button>
          );
        })}
      </div>

      <div id="role-panel" role="tabpanel" aria-live="polite" className="mt-10 border-t border-rule pt-8">
        {/* Keyed by role: each switch replays the entrance. */}
        <div key={role.id} className="role-panel grid gap-8 md:grid-cols-12">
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
              {role.highlights.map((h, i) => (
                <li key={h} className="role-hl grid grid-cols-[20px_1fr] gap-2" style={{ animationDelay: `${120 + i * 90}ms` }}>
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
            {caseByRole(role.id) && (
              <Link href={`/experience/${caseByRole(role.id)!.slug}/`} className="btn mt-8">
                Read the {role.org} case study <ArrowRight />
              </Link>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
