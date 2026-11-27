"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { matrixRoleLabels, matrixRoles, roles, skillGroups } from "@/content/profile";

/**
 * Skills as data streams (after the user's references: binary → funnel → many outputs; sources → core → documents).
 * Left: each role with its skill vector shown as bits. Every line is one fact: the resume names that skill in that
 * role. All lines pass through one core and fan out to the skills, grouped by domain. Brighter lines are more
 * recent roles. Hover or select a role or skill to trace its lines; the Table view is the accessible twin.
 */

type Group = (typeof skillGroups)[number];
type Skill = { skill: string; used: number[]; group: string };

const byId = new Map(roles.map((r) => [r.id, r]));
const ORDER = matrixRoles.map((id) => byId.get(id)!); // apollo … hca (oldest → newest)
const NEWEST_FIRST = [...ORDER].reverse();
const RECENCY = [0.3, 0.38, 0.5, 0.66, 0.95]; // by role index in ORDER
const ALL_SKILLS: Skill[] = skillGroups.flatMap((g) => g.rows.map((r) => ({ ...r, group: g.group })));

function span(used: number[]) {
  const rs = ORDER.filter((_, i) => used[i]);
  const first = Math.floor(Math.min(...rs.map((r) => r.startY)));
  const last = rs.some((r) => r.current) ? "now" : String(Math.floor(Math.max(...rs.map((r) => r.endY)) - 0.01));
  return `${first}–${last}`;
}

type Layout = {
  W: number;
  H: number;
  core: { x: number; y: number };
  roles: { i: number; x: number; y: number; w: number; h: number; ax: number; ay: number }[];
  skills: { s: Skill; x: number; y: number; w: number; h: number; ax: number; ay: number }[];
  headers: { label: string; x: number; y: number }[];
  wide: boolean;
};

function layout(groups: Group[], wide: boolean): Layout {
  const skills: Layout["skills"] = [];
  const headers: Layout["headers"] = [];
  if (wide) {
    const W = 1200;
    let y = 34;
    for (const g of groups) {
      headers.push({ label: g.group, x: 820, y: y + 12 });
      y += 22;
      for (const r of g.rows) {
        skills.push({ s: { ...r, group: g.group }, x: 820, y, w: 360, h: 32, ax: 820, ay: y + 16 });
        y += 40;
      }
      y += 6;
    }
    const H = Math.max(y + 10, 560);
    const roleH = 76;
    const rolesL = NEWEST_FIRST.map((r) => {
      const i = ORDER.indexOf(r);
      const k = NEWEST_FIRST.indexOf(r);
      const cy = (H * (k + 0.5)) / 5;
      return { i, x: 30, y: cy - roleH / 2, w: 220, h: roleH, ax: 250, ay: cy };
    });
    return { W, H, core: { x: 540, y: H / 2 }, roles: rolesL, skills, headers, wide };
  }
  // Narrow: roles across the top, core in the middle, skills listed below.
  const W = 400;
  const cardW = 74;
  const rolesN = NEWEST_FIRST.map((r, k) => {
    const i = ORDER.indexOf(r);
    const x = 6 + k * (cardW + 3.5);
    return { i, x, y: 10, w: cardW, h: 66, ax: x + cardW / 2, ay: 76 };
  });
  let y = 250;
  for (const g of groups) {
    headers.push({ label: g.group, x: 72, y: y + 12 });
    y += 22;
    for (const r of g.rows) {
      skills.push({ s: { ...r, group: g.group }, x: 44, y, w: 348, h: 30, ax: 44, ay: y + 15 });
      y += 36;
    }
    y += 6;
  }
  return { W, H: y + 10, core: { x: 200, y: 168 }, roles: rolesN, skills, headers, wide };
}

export default function SkillStreams({ groups }: { groups: Group[] }) {
  const box = useRef<HTMLDivElement>(null);
  const [wide, setWide] = useState(true); // same on server and client; measured after mount
  const [hover, setHover] = useState<{ kind: "role" | "skill"; key: string } | null>(null);
  const [pinned, setPinned] = useState<{ kind: "role" | "skill"; key: string } | null>(null);
  const [reduce, setReduce] = useState(false);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setWide(e.contentRect.width >= 760));
    ro.observe(el);
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const on = () => setReduce(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => {
      ro.disconnect();
      mq.removeEventListener("change", on);
    };
  }, []);

  const L = useMemo(() => layout(groups, wide), [groups, wide]);
  // Both layouts' proportions, so CSS can reserve the right height from the first paint. The server can't know the
  // width and renders the wide layout; without this, phones and tablets jumped ~1,300px when the narrow one mounted.
  const frame = useMemo(() => {
    const w = layout(groups, true);
    const n = layout(groups, false);
    return { "--st-ar-wide": `${w.W} / ${w.H}`, "--st-ar-narrow": `${n.W} / ${n.H}` } as React.CSSProperties;
  }, [groups]);

  // One stream per (role, skill) fact, routed role → core → skill with small offsets so lines bundle, not overlap.
  const streams = useMemo(() => {
    const pairs: { i: number; s: Skill; d: string; key: string }[] = [];
    const outCount = new Map<number, number>();
    const inCount = new Map<string, number>();
    const total: { i: number; s: Skill }[] = [];
    for (const sk of L.skills)
      sk.s.used.forEach((u, i) => {
        if (u) total.push({ i, s: sk.s });
      });
    const outTotals = new Map<number, number>();
    total.forEach((p) => outTotals.set(p.i, (outTotals.get(p.i) ?? 0) + 1));
    const N = total.length;
    total.forEach((p, n) => {
      const role = L.roles.find((r) => r.i === p.i)!;
      const sk = L.skills.find((x) => x.s.skill === p.s.skill)!;
      const ko = outCount.get(p.i) ?? 0;
      outCount.set(p.i, ko + 1);
      const ki = inCount.get(p.s.skill) ?? 0;
      inCount.set(p.s.skill, ki + 1);
      const nOut = outTotals.get(p.i)!;
      const nIn = p.s.used.reduce((a, b) => a + b, 0);
      const pOff = (n - (N - 1) / 2) * (L.wide ? 0.75 : 0.6);
      let d: string;
      if (L.wide) {
        const s = { x: role.ax, y: role.ay + (ko - (nOut - 1) / 2) * 2.4 };
        const c = { x: L.core.x, y: L.core.y + pOff };
        const e = { x: sk.ax, y: sk.ay + (ki - (nIn - 1) / 2) * 3 };
        d = `M${s.x} ${s.y.toFixed(1)} C${s.x + 150} ${s.y.toFixed(1)},${c.x - 160} ${c.y.toFixed(1)},${c.x} ${c.y.toFixed(1)} C${c.x + 160} ${c.y.toFixed(1)},${e.x - 150} ${e.y.toFixed(1)},${e.x} ${e.y.toFixed(1)}`;
      } else {
        const s = { x: role.ax + (ko - (nOut - 1) / 2) * 1.8, y: role.ay };
        const c = { x: L.core.x + pOff, y: L.core.y };
        const e = { x: sk.ax, y: sk.ay + (ki - (nIn - 1) / 2) * 2.6 };
        d = `M${s.x.toFixed(1)} ${s.y} C${s.x.toFixed(1)} ${s.y + 50},${c.x.toFixed(1)} ${c.y - 50},${c.x.toFixed(1)} ${c.y} C${c.x.toFixed(1)} ${c.y + 70},${e.x - 34} ${e.y.toFixed(1)},${e.x} ${e.y.toFixed(1)}`;
      }
      pairs.push({ i: p.i, s: p.s, d, key: `${p.i}-${p.s.skill}` });
    });
    return pairs;
  }, [L]);

  const focus = hover ?? pinned;
  const lit = (i: number, skill: string) =>
    !focus ? null : focus.kind === "role" ? focus.key === String(i) : focus.key === skill;
  const roleLit = (i: number) =>
    !focus ? null : focus.kind === "role" ? focus.key === String(i) : !!L.skills.find((s) => s.s.skill === focus.key)?.s.used[i];
  const skillLit = (sk: Skill) =>
    !focus ? null : focus.kind === "skill" ? focus.key === sk.skill : !!sk.used[Number(focus.key)];

  const toggle = (f: { kind: "role" | "skill"; key: string }) =>
    setPinned((p) => (p && p.kind === f.kind && p.key === f.key ? null : f));
  const keyAct = (fn: () => void) => (e: React.KeyboardEvent) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      fn();
    }
  };

  // A few travelling sparks, spread across roles (none under reduced motion).
  const sparks = reduce ? [] : streams.filter((_, n) => n % 3 === 0).slice(0, 16);

  return (
    <div ref={box} className="streams mt-8" onMouseLeave={() => setHover(null)}>
      <div className="mb-5 flex flex-wrap items-center gap-x-6 gap-y-2 text-[13px] text-paper-dim">
        <span className="inline-flex items-center gap-2">
          <svg width="36" height="8" aria-hidden="true">
            <path d="M0 4h36" stroke="var(--signal)" strokeOpacity="0.95" strokeWidth="2" />
          </svg>
          Current role
        </span>
        <span className="inline-flex items-center gap-2">
          <svg width="36" height="8" aria-hidden="true">
            <path d="M0 4h36" stroke="var(--signal)" strokeOpacity="0.32" strokeWidth="2" />
          </svg>
          Earlier roles (fainter = older)
        </span>
        <span>Each line: the resume names that skill in that role. Select a role or a skill to trace it.</span>
      </div>

      <div className="streams-frame" style={frame}>
      <svg viewBox={`0 0 ${L.W} ${L.H}`} className="streams-svg" role="group" aria-label="Skills by role, drawn as streams through a central core">
        <defs>
          <radialGradient id="st-core">
            <stop offset="0" stopColor="var(--signal)" stopOpacity="0.55" />
            <stop offset="0.45" stopColor="var(--signal)" stopOpacity="0.16" />
            <stop offset="1" stopColor="var(--signal)" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* streams */}
        <g className="st-lines" aria-hidden="true">
          {streams.map((p) => {
            const l = lit(p.i, p.s.skill);
            return (
              <g key={p.key} className={`st-line ${l === null ? "" : l ? "on" : "dim"}`}>
                <path d={p.d} className="base" style={{ strokeOpacity: RECENCY[p.i] * (l ? 1.05 : 0.75) }} />
                {!reduce && <path d={p.d} className="flow" style={{ animationDuration: `${5 + ((p.key.length * 7) % 5)}s`, strokeOpacity: RECENCY[p.i] }} />}
              </g>
            );
          })}
          {sparks.map((p, n) => (
            <circle key={`spark-${p.key}`} r={L.wide ? 2.6 : 2} className={`st-spark ${lit(p.i, p.s.skill) === false ? "dim" : ""}`}>
              {/* Negative begin: each spark is already mid-flight at load, so none waits at the SVG origin. */}
              <animateMotion dur={`${3.2 + (n % 5) * 0.7}s`} begin={`-${((n * 0.37) % 3).toFixed(2)}s`} repeatCount="indefinite" path={p.d} />
            </circle>
          ))}
        </g>

        {/* core: the dotted sphere every line passes through */}
        <g className="st-core" aria-hidden="true" transform={`translate(${L.core.x} ${L.core.y})`}>
          <circle r={L.wide ? 92 : 64} fill="url(#st-core)" />
          <circle r={L.wide ? 30 : 22} className="ring" />
          {Array.from({ length: 46 }, (_, k) => {
            const yy = 1 - (k / 45) * 2;
            const rr = Math.sqrt(1 - yy * yy);
            const th = k * 2.39996;
            const R = L.wide ? 26 : 19;
            const z = Math.sin(th) * rr;
            return <circle key={k} cx={(Math.cos(th) * rr * R).toFixed(2)} cy={(yy * R).toFixed(2)} r={(0.8 + 0.7 * (z + 1) / 2).toFixed(2)} className="dot" style={{ opacity: 0.35 + 0.65 * ((z + 1) / 2) }} />;
          })}
        </g>
        <text
          x={L.wide ? L.core.x : L.core.x + 40}
          y={L.wide ? L.core.y + 60 : L.core.y + 4}
          className="st-core-label"
          textAnchor={L.wide ? "middle" : "start"}
        >
          {`${L.roles.length} roles · ${L.skills.length} skills`}
        </text>

        {/* roles: each with its skill vector as bits (1 = named in that role) */}
        {L.roles.map((r) => {
          const role = ORDER[r.i];
          const st = roleLit(r.i);
          const bits = ALL_SKILLS.map((s) => s.used[r.i]);
          const label = matrixRoleLabels[matrixRoles[r.i]];
          return (
            <g
              key={r.i}
              className={`st-node st-role ${st === null ? "" : st ? "on" : "dim"} ${pinned?.kind === "role" && pinned.key === String(r.i) ? "sel" : ""} ${role.current ? "now" : ""}`}
              role="button"
              tabIndex={0}
              aria-pressed={pinned?.kind === "role" && pinned.key === String(r.i)}
              aria-describedby={`st-d-${r.i}`}
              onMouseEnter={() => setHover({ kind: "role", key: String(r.i) })}
              onFocus={() => setHover({ kind: "role", key: String(r.i) })}
              onBlur={() => setHover(null)}
              onClick={() => toggle({ kind: "role", key: String(r.i) })}
              onKeyDown={keyAct(() => toggle({ kind: "role", key: String(r.i) }))}
            >
              <rect className="box" x={r.x} y={r.y} width={r.w} height={r.h} rx="10" />
              {L.wide ? (
                <>
                  <text className="t1" x={r.x + 14} y={r.y + 24}>
                    {role.org}
                  </text>
                  <text className="t2" x={r.x + 14} y={r.y + 41}>
                    {role.start.slice(-4)}–{role.end === "Present" ? "now" : role.end.slice(-4)}
                  </text>
                  {bits.map((b, k) => (
                    <rect key={k} className={`bit ${b ? "one" : ""}`} x={r.x + 14 + k * 12.6} y={r.y + 52} width="9" height="9" rx="2" />
                  ))}
                </>
              ) : (
                <>
                  <text className="t1" x={r.x + r.w / 2} y={r.y + 20} textAnchor="middle">
                    {label}
                  </text>
                  <text className="t2" x={r.x + r.w / 2} y={r.y + 35} textAnchor="middle">
                    {role.start.slice(-4)}
                  </text>
                  {bits.map((b, k) => (
                    <rect key={k} className={`bit ${b ? "one" : ""}`} x={r.x + 5 + (k % 8) * 8.2} y={r.y + 42 + Math.floor(k / 8) * 9} width="6" height="6" rx="1.5" />
                  ))}
                </>
              )}
            </g>
          );
        })}

        {/* skills: document cards grouped by domain */}
        {L.headers.map((h) => (
          <text key={h.label} className="st-head" x={h.x} y={h.y}>
            {h.label.toUpperCase()}
          </text>
        ))}
        {L.skills.map((k) => {
          const st = skillLit(k.s);
          const isSel = pinned?.kind === "skill" && pinned.key === k.s.skill;
          return (
            <g
              key={k.s.skill}
              className={`st-node st-skill ${st === null ? "" : st ? "on" : "dim"} ${isSel ? "sel" : ""}`}
              role="button"
              tabIndex={0}
              aria-pressed={isSel}
              aria-describedby={`st-ds-${ALL_SKILLS.findIndex((x) => x.skill === k.s.skill)}`}
              onMouseEnter={() => setHover({ kind: "skill", key: k.s.skill })}
              onFocus={() => setHover({ kind: "skill", key: k.s.skill })}
              onBlur={() => setHover(null)}
              onClick={() => toggle({ kind: "skill", key: k.s.skill })}
              onKeyDown={keyAct(() => toggle({ kind: "skill", key: k.s.skill }))}
            >
              <rect className="box" x={k.x} y={k.y} width={k.w} height={k.h} rx="7" />
              <path className="doc" d={`M${k.x + 12} ${k.y + 8}h7l3 3v11h-10z M${k.x + 19} ${k.y + 8}v3h3`} />
              <text className="t1" x={k.x + 32} y={k.y + k.h / 2 + 4.5}>
                {k.s.skill}
              </text>
              <text className="t2" x={k.x + k.w - 12} y={k.y + k.h / 2 + 4} textAnchor="end">
                {span(k.s.used)}
              </text>
            </g>
          );
        })}
      </svg>
      </div>
      {/* Descriptions for assistive tech; names come from the visible text. */}
      <div className="sr-only">
        {ORDER.map((role, i) => (
          <p key={role.id} id={`st-d-${i}`}>
            {role.title}, {role.start} to {role.end}. Named skills: {ALL_SKILLS.filter((s) => s.used[i]).map((s) => s.skill).join(", ")}.
          </p>
        ))}
        {ALL_SKILLS.map((s, j) => (
          <p key={s.skill} id={`st-ds-${j}`}>
            Named at {ORDER.filter((_, i) => s.used[i]).map((r) => r.org).join(", ")}.
          </p>
        ))}
      </div>
    </div>
  );
}
