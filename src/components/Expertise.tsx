"use client";

import { useMemo, useRef, useState } from "react";
import AttentionMatrix from "./AttentionMatrix";
import SkillStreams from "./SkillStreams";
import { matrixRoleLabels, matrixRoles, roles, skillGroups } from "@/content/profile";

/**
 * Skills over time. Each bar spans the roles whose resume entries name the skill (binary: named or not, no
 * invented proficiency). Form per the dataviz method: emphasis (current role in the accent, earlier roles in a
 * context grey), direct role labels on the axis, per-mark hover, one filter row above, and a table view twin.
 */
const T0 = 2014;
const T1 = 2027;
const pct = (y: number) => ((y - T0) / (T1 - T0)) * 100;
const roleById = new Map(roles.map((r) => [r.id, r]));
const ordered = matrixRoles.map((id) => roleById.get(id)!);
const CURRENT = ordered.find((r) => r.current)!;
const YEARS = [2014, 2016, 2018, 2020, 2022, 2024, 2026];

type Tip = { skill: string; roleId: string; x: number; y: number } | null;

function spanLabel(used: number[]) {
  const rs = ordered.filter((_, i) => used[i]);
  const first = Math.floor(Math.min(...rs.map((r) => r.startY)));
  const last = rs.some((r) => r.current) ? "now" : String(Math.floor(Math.max(...rs.map((r) => r.endY)) - 0.01));
  return `${first}–${last}`;
}

export default function Expertise() {
  const [group, setGroup] = useState<string>("All");
  const [view, setView] = useState<"streams" | "timeline" | "table">("streams");
  const [hoverRole, setHoverRole] = useState<string | null>(null);
  const [pinnedRole, setPinnedRole] = useState<string | null>(null);
  const [hoverSkill, setHoverSkill] = useState<string | null>(null);
  const [tip, setTip] = useState<Tip>(null);
  const box = useRef<HTMLDivElement>(null);

  const groups = useMemo(() => (group === "All" ? skillGroups : skillGroups.filter((g) => g.group === group)), [group]);
  const roleFocus = hoverRole ?? pinnedRole;

  const showTip = (e: React.MouseEvent<HTMLElement>, skill: string, roleId: string) => {
    const b = box.current?.getBoundingClientRect();
    const r = e.currentTarget.getBoundingClientRect();
    if (!b) return;
    setTip({ skill, roleId, x: r.left + r.width / 2 - b.left, y: r.top - b.top });
  };

  const tipRole = tip ? roleById.get(tip.roleId)! : null;

  return (
    <div className="mt-10">
      {/* One control row above everything it scopes */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="group" aria-label="Filter by domain" className="flex flex-wrap gap-1.5">
          {["All", ...skillGroups.map((g) => g.group)].map((g) => (
            <button key={g} type="button" aria-pressed={group === g} onClick={() => setGroup(g)} className={`arch-flow-btn ${group === g ? "is-on" : ""}`}>
              {g}
            </button>
          ))}
        </div>
        <div role="group" aria-label="View" className="flex gap-1.5">
          {(["streams", "timeline", "table"] as const).map((v) => (
            <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)} className={`arch-flow-btn ${view === v ? "is-on" : ""}`}>
              {v === "streams" ? "Streams" : v === "timeline" ? "Timeline" : "Table"}
            </button>
          ))}
        </div>
      </div>

      {view === "table" ? (
        <AttentionMatrix groups={groups} />
      ) : view === "streams" ? (
        <SkillStreams groups={groups} />
      ) : (
        <div ref={box} className="sk relative mt-8" onMouseLeave={() => { setTip(null); setHoverRole(null); setHoverSkill(null); }}>
          {/* Legend: identity is never colour alone (roles are labelled on the axis too) */}
          <div className="mb-5 flex flex-wrap items-center gap-x-6 gap-y-2 text-[13px] text-paper-dim">
            <span className="inline-flex items-center gap-2">
              <span className="sk-swatch now" aria-hidden /> Current role ({CURRENT.org})
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="sk-swatch past" aria-hidden /> Earlier roles
            </span>
            <span>Bars span the roles whose resume entries name the skill.</span>
          </div>

          {/* Role axis (top): direct labels, also a highlight control */}
          <div className="sk-row sk-head" aria-hidden={false}>
            <span className="sk-name t-label">Skill</span>
            <div className="sk-track">
              {ordered.map((r) => {
                const mid = (r.startY + r.endY) / 2;
                const on = roleFocus === r.id;
                return (
                  <button
                    key={r.id}
                    type="button"
                    className={`sk-role ${on ? "on" : ""}`}
                    style={{ left: `${pct(mid)}%` }}
                    aria-pressed={pinnedRole === r.id}
                    aria-label={`Highlight skills named at ${r.org}`}
                    onMouseEnter={() => setHoverRole(r.id)}
                    onMouseLeave={() => setHoverRole(null)}
                    onFocus={() => setHoverRole(r.id)}
                    onBlur={() => setHoverRole(null)}
                    onClick={() => setPinnedRole((p) => (p === r.id ? null : r.id))}
                  >
                    {matrixRoleLabels[r.id as (typeof matrixRoles)[number]]}
                  </button>
                );
              })}
            </div>
            <span className="sk-span t-label">Span</span>
          </div>

          <div className="relative">
            {/* Role boundaries and today, as recessive solid hairlines */}
            <div className="sk-grid-lines" aria-hidden="true">
              {ordered.map((r) => (
                <span key={r.id} className={`sk-vline ${roleFocus === r.id ? "on" : ""}`} style={{ left: `${pct(r.startY)}%` }} />
              ))}
              <span className="sk-vline now" style={{ left: `${pct(CURRENT.endY)}%` }} />
            </div>

            <ul className="relative">
              {groups.map((g) => (
                <li key={g.group}>
                  <p className="sk-group t-label">{g.group}</p>
                  <ul>
                    {g.rows.map((row) => {
                      const named = ordered.filter((_, i) => row.used[i]);
                      const label = `${row.skill}: named at ${named.map((r) => `${r.org} (${r.start} – ${r.end})`).join(", ")}.`;
                      const rowOn = hoverSkill === row.skill;
                      return (
                        <li
                          key={row.skill}
                          tabIndex={0}
                          aria-label={label}
                          className={`sk-row sk-skill ${rowOn ? "on" : ""}`}
                          onMouseEnter={() => setHoverSkill(row.skill)}
                          onFocus={() => setHoverSkill(row.skill)}
                          onBlur={() => setHoverSkill(null)}
                        >
                          <span className="sk-name">{row.skill}</span>
                          <div className="sk-track" aria-hidden="true">
                            <span className="sk-base" />
                            {ordered.map((r, i) => {
                              if (!row.used[i]) return null;
                              const state = roleFocus ? (roleFocus === r.id ? "on" : "dim") : "";
                              return (
                                <span
                                  key={r.id}
                                  className={`sk-seg ${r.current ? "now" : "past"} ${state}`}
                                  style={{ left: `calc(${pct(r.startY)}% + 1px)`, width: `calc(${pct(r.endY) - pct(r.startY)}% - 2px)` }}
                                  onMouseEnter={(e) => {
                                    setHoverRole(r.id);
                                    showTip(e, row.skill, r.id);
                                  }}
                                  onMouseLeave={() => {
                                    setHoverRole(null);
                                    setTip(null);
                                  }}
                                />
                              );
                            })}
                          </div>
                          <span className="sk-span t-data">{spanLabel(row.used)}</span>
                        </li>
                      );
                    })}
                  </ul>
                </li>
              ))}
            </ul>
          </div>

          {/* Year axis (bottom) */}
          <div className="sk-row sk-axis" aria-hidden="true">
            <span className="sk-name" />
            <div className="sk-track">
              {YEARS.map((y) => (
                <span key={y} className={`sk-year ${y % 4 === 0 ? "minor" : ""}`} style={{ left: `${pct(y)}%` }}>
                  {y}
                </span>
              ))}
              <span className="sk-now-label" style={{ left: `${pct(CURRENT.endY)}%` }}>
                now
              </span>
            </div>
            <span className="sk-span" />
          </div>

          {/* Tooltip: value (role) leads, the skill follows */}
          {tip && tipRole && (
            <div className="sk-tip" style={{ left: tip.x, top: tip.y }} role="presentation">
              <p className="font-medium text-paper">{tipRole.org}</p>
              <p className="t-data text-paper-dim">
                {tipRole.title} · {tipRole.start} – {tipRole.end}
              </p>
              <p className="mt-1 text-[12px] text-paper-dim">{tip.skill}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
