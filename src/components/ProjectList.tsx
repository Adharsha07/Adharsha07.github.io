"use client";

import { useState } from "react";
import type { Project } from "@/content/profile";
import type { FormId } from "@/lib/particleForms";
import { ArrowRight, ArrowUpRight, Check } from "./Icons";
import CardBurst from "./CardBurst";
import ProjectVisual from "./ProjectVisual";

const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

/**
 * Projects as hooks: each card shows the project's form, name, one-line hook and main skill. Opening a card bursts it
 * (its form and a particle burst across the card), then a quick overview unfolds: summary, evidence, key stack,
 * dashboard screenshot and links; "Full details" adds how it works, limits and the whole stack. One card open at a
 * time; both levels are real disclosure buttons (aria-expanded), and closed content is inert.
 */
export default function ProjectList({ projects, forms }: { projects: Project[]; forms: Record<string, FormId> }) {
  const [openId, setOpenId] = useState<string | null>(null);
  const [moreId, setMoreId] = useState<string | null>(null);

  return (
    <ol className="mt-12 grid gap-4">
      {projects.map((p, i) => {
        const open = openId === p.id;
        // Frosted, not refracting (no data-glass): each card's form animates, and a refraction filter reruns with it,
        // which made the list stutter.
        return (
          <li key={p.id}>
            <article data-project={p.id} className={`proj glass ${open ? "is-open" : ""}`} aria-labelledby={`p-${p.id}`}>
              <CardBurst active={open} />
              <h3 className="m-0">
                <button
                  type="button"
                  id={`p-${p.id}`}
                  className={`proj-hook ${p.shot ? "has-peek" : ""}`}
                  aria-expanded={open}
                  aria-controls={`pd-${p.id}`}
                  onClick={() => {
                    setOpenId(open ? null : p.id);
                    setMoreId(null);
                  }}
                >
                  <ProjectVisual className="proj-form" form={forms[p.id] ?? "lattice"} open={open} />
                  <span className="proj-head">
                    <span className="proj-num t-data">{String(i + 1).padStart(2, "0")}</span>
                    <span className="proj-name t-heading">{p.name}</span>
                    <span className="proj-line text-paper-dim">{p.hook}</span>
                    <span className="proj-meta">
                      <span className="proj-skill t-data">
                        <span className="sr-only">Main skill: </span>
                        {p.mainSkill}
                      </span>
                      <span className="t-data text-paper-dim">{p.status}</span>
                    </span>
                  </span>
                  {/* A glimpse of the running app; the full screenshot, with its description, is in the overview. */}
                  {p.shot && (
                    <span className="proj-peek" aria-hidden>
                      {/* eslint-disable-next-line @next/next/no-img-element -- static export with unoptimized images */}
                      <img src={`${BASE}/projects/${p.shot.file}`} alt="" width={1200} height={750} loading="lazy" decoding="async" />
                    </span>
                  )}
                  <span className="proj-toggle t-data" aria-hidden>
                    {open ? "Close" : "Open"}
                    <span className="proj-plus" />
                  </span>
                </button>
              </h3>

              <div id={`pd-${p.id}`} className="proj-detail" inert={!open}>
                <div className="proj-detail-inner">
                  <div>
                    {/* Quick overview: what it is, what is proven, what it looks like, where it lives. */}
                    <div className="grid gap-8 lg:grid-cols-12">
                      <div className="lg:col-span-6">
                        <p className="t-label mb-3">Quick overview</p>
                        <p className="text-[17px] leading-relaxed">{p.summary}</p>
                        <ul className="mt-6 grid gap-2.5 text-[15px]" aria-label="Evidence">
                          {p.evidence.map((e) => (
                            <li key={e} className="grid grid-cols-[16px_1fr] gap-2">
                              <Check className="mt-1 text-signal" />
                              {e}
                            </li>
                          ))}
                        </ul>
                        <ul className="mt-6 flex flex-wrap gap-2" aria-label="Stack">
                          {p.stack.slice(0, 6).map((s) => (
                            <li key={s} className="proj-chip t-data">
                              {s}
                            </li>
                          ))}
                        </ul>
                        <div className="mt-7 flex flex-wrap items-center gap-3">
                          {p.demo && (
                            <a href={p.demo} className="btn btn-primary" target="_blank" rel="noopener noreferrer">
                              Live demo <ArrowUpRight className="up" />
                              <span className="sr-only"> (opens in a new tab)</span>
                            </a>
                          )}
                          {p.repo ? (
                            <a href={p.repo} className="btn" target="_blank" rel="noopener noreferrer">
                              Source on GitHub <ArrowUpRight className="up" />
                              <span className="sr-only"> (opens in a new tab)</span>
                            </a>
                          ) : (
                            <span className="t-data text-paper-dim">{p.private ? "Repository private" : "Repository not public yet"}</span>
                          )}
                          {p.id === "fraud" && (
                            <a href="#agents" className="btn">
                              Run its workflow <ArrowRight />
                            </a>
                          )}
                        </div>
                      </div>
                      <div className="lg:col-span-6">
                        {p.shot ? (
                          <figure className="proj-shot">
                            {/* eslint-disable-next-line @next/next/no-img-element -- static export with unoptimized images */}
                            <img src={`${BASE}/projects/${p.shot.file}`} alt={p.shot.alt} width={1200} height={750} loading="lazy" decoding="async" />
                            <figcaption className="t-data mt-3 text-paper-dim">Screenshot of the running app, synthetic data.</figcaption>
                          </figure>
                        ) : (
                          <div className="proj-flow glass">
                            <p className="t-label mb-3">How it works</p>
                            <ul className="grid gap-3 text-[15px] text-paper-dim">
                              {p.how.slice(0, 2).map((h) => (
                                <li key={h}>{h}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      className="proj-more t-data mt-8"
                      aria-expanded={moreId === p.id}
                      aria-controls={`pm-${p.id}`}
                      onClick={() => setMoreId(moreId === p.id ? null : p.id)}
                    >
                      {moreId === p.id ? "Hide full details" : "Full details"}
                      <span className="proj-plus" aria-hidden />
                    </button>
                    <div id={`pm-${p.id}`} className={`proj-detail ${moreId === p.id ? "is-shown" : ""}`} inert={moreId !== p.id}>
                      <div className="proj-detail-inner">
                        <div className="grid gap-8 pt-6 lg:grid-cols-12">
                          <div className="lg:col-span-7">
                            <p className="t-label mb-3">How it works</p>
                            <ul className="grid gap-3 text-[15px] text-paper-dim">
                              {p.how.map((h) => (
                                <li key={h}>{h}</li>
                              ))}
                            </ul>
                          </div>
                          <div className="lg:col-span-5">
                            <p className="t-label mb-2">Limits</p>
                            <p className="text-[15px] text-paper-dim">{p.limits}</p>
                            <p className="t-label mt-6 mb-2">Full stack</p>
                            <p className="t-data text-paper-dim">{p.stack.join(" · ")}</p>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </article>
          </li>
        );
      })}
    </ol>
  );
}
