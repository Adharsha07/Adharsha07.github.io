"use client";

import { useState } from "react";
import { matrixRoleLabels, matrixRoles, skillGroups } from "@/content/profile";

/** Table view of the skills chart: skills × roles. Colour is never the only signal (each cell says used / not listed). */
export default function AttentionMatrix({ groups = skillGroups }: { groups?: typeof skillGroups }) {
  const [col, setCol] = useState<number | null>(null);
  const [row, setRow] = useState<string | null>(null);

  return (
    <div className="relative mt-8 overflow-x-auto pb-2" tabIndex={0} role="region" aria-label="Skills by role table, scrollable">
      <table className="w-full min-w-[560px] border-collapse" onMouseLeave={() => { setCol(null); setRow(null); }}>
        <caption className="t-label pb-4 text-left">Skill used in role · source: resume</caption>
        <thead>
          <tr>
            <th scope="col" className="w-[44%]">
              <span className="sr-only">Skill</span>
            </th>
            {matrixRoles.map((r, i) => (
              <th
                key={r}
                scope="col"
                onMouseEnter={() => setCol(i)}
                className={`t-data px-1 pb-3 text-center font-normal transition-colors ${col === i ? "text-signal" : "text-paper-dim"}`}
              >
                {matrixRoleLabels[r]}
              </th>
            ))}
            <th scope="col" className="t-data pb-3 pl-3 text-right font-normal text-paper-dim">
              roles
            </th>
          </tr>
        </thead>
        {groups.map((g) => (
          <tbody key={g.group}>
            <tr>
              <th scope="colgroup" colSpan={matrixRoles.length + 2} className="t-label pt-5 pb-2 text-left font-medium">
                {g.group}
              </th>
            </tr>
            {g.rows.map((r) => {
              const rowOn = row === r.skill;
              const count = r.used.reduce((a, b) => a + b, 0);
              return (
                <tr
                  key={r.skill}
                  tabIndex={0}
                  onMouseEnter={() => setRow(r.skill)}
                  onFocus={() => setRow(r.skill)}
                  onBlur={() => setRow(null)}
                  className="outline-offset-0"
                >
                  <th scope="row" className={`t-data py-1 pr-4 text-left font-normal transition-colors ${rowOn ? "text-paper" : "text-paper-dim"}`}>
                    {r.skill}
                  </th>
                  {r.used.map((u, i) => {
                    const hot = u === 1 && (rowOn || col === i);
                    return (
                      <td key={i} className="px-1 py-1 text-center" onMouseEnter={() => setCol(i)}>
                        <span
                          className="mx-auto block size-6 border transition-[background-color,border-color] duration-[420ms] ease-[var(--ease-act)] sm:size-7"
                          style={{
                            background: u ? (hot ? "var(--signal)" : "color-mix(in oklab, var(--paper) 78%, transparent)") : "transparent",
                            borderColor: u ? (hot ? "var(--signal)" : "transparent") : "var(--rule)",
                          }}
                        />
                        <span className="sr-only">{u ? "used" : "not listed"}</span>
                      </td>
                    );
                  })}
                  <td className="t-data py-1 pl-3 text-right text-paper-dim">{count}</td>
                </tr>
              );
            })}
          </tbody>
        ))}
      </table>
    </div>
  );
}
