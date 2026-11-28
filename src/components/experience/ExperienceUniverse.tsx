"use client";
/* eslint-disable react-hooks/immutability -- `control` is a mutable steering object read by the WebGL frame loop
   (ExperienceField); event handlers write to it on purpose so hover, click and scroll never re-render the canvas. */

import dynamic from "next/dynamic";
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { ArrowLeft, ArrowRight } from "@/components/Icons";
import SphereFallback from "@/components/SphereFallback";
import { caseStudies, type CaseSlug, type CaseStudy } from "@/content/caseStudies";
import { ACCENT } from "@/lib/experienceFormations";
import { getGl, getQuality } from "@/lib/experienceQuality";
import type { FieldControl } from "./ExperienceField";

const ExperienceField = dynamic(() => import("./ExperienceField"), { ssr: false });
// The case-study body (architecture, demos) loads on first hover or focus of a card, not with the home page.
const loadBody = () => import("@/components/case/CaseBody");
const CaseBody = dynamic(loadBody, { ssr: false, loading: () => <p className="wrap t-data py-16 text-paper-dim">Loading the case study…</p> });

/**
 * Professional experience as one neural particle system with five liquid-glass cards around it.
 *
 * Hover a card: the sphere leans toward it, takes the company's accent and its connections run faster.
 * Click: the card lights up, the others recede, the particles are drawn to it and re-form into the company's
 * formation, and the card expands into the full case study (the same content as /experience/<slug>/). Inside, the
 * formation stays alive beside the text and responds to the section in view; previous/next morph straight from one
 * company to the next; Back (or Escape, or the browser's back button) reverses everything into the sphere.
 *
 * Every card is a real link to the standalone case study, so it works without JavaScript or WebGL; the expansion is
 * an enhancement on top. The whole experience runs as one persistent canvas; it renders only while the section or an
 * open case study is on screen, and the hero's neural core pauses meanwhile.
 */

// Chronological: the career reads left column, right column, then the present at the centre.
const ORDER: CaseSlug[] = ["apollo", "ups", "la-county", "fiserv", "hca"];
const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
const years = (c: CaseStudy) => {
  const ys = c.dates.match(/\d{4}/g) ?? [];
  return `${ys[0]} – ${/Present/i.test(c.dates) ? "now" : ys[1]}`;
};
const bySlug = (s: CaseSlug) => caseStudies.find((c) => c.slug === s)!;
/** Position in the career, oldest first (the standalone pages number newest first). */
const nth = (s: CaseSlug) => String(ORDER.indexOf(s) + 1).padStart(2, "0");

function Glyph({ slug }: { slug: CaseSlug }) {
  // A small mark per company that echoes its particle formation.
  const p = { fill: "none", stroke: "currentColor", strokeWidth: 1.4, strokeLinecap: "round" as const };
  return (
    <svg viewBox="0 0 28 28" width="28" height="28" aria-hidden="true" className="xp-glyph">
      {slug === "hca" && (
        <g {...p}>
          <circle cx="14" cy="14" r="3.2" />
          {[[6, 7], [22, 7], [6, 21], [22, 21]].map(([x, y]) => (
            <g key={`${x}${y}`}>
              <circle cx={x} cy={y} r="2.2" />
              <path d={`M14 14 L${x} ${y}`} opacity="0.6" />
            </g>
          ))}
        </g>
      )}
      {slug === "fiserv" && (
        <g {...p}>
          <path d="M4 18 L10 9 L17 15 L24 6 M10 9 L12 22 L17 15" opacity="0.7" />
          {[[4, 18], [10, 9], [17, 15], [24, 6], [12, 22]].map(([x, y]) => (
            <circle key={`${x}${y}`} cx={x} cy={y} r="1.8" />
          ))}
          <circle cx="24" cy="6" r="4" opacity="0.5" />
        </g>
      )}
      {slug === "la-county" && (
        <g {...p}>
          {[6, 14, 22].map((y) => (
            <path key={y} d={`M5 ${y} H23`} opacity={y === 14 ? 1 : 0.6} />
          ))}
          {[8, 14, 20].map((x) => (
            <path key={x} d={`M${x} 6 V22`} strokeDasharray="1.5 2.5" opacity="0.7" />
          ))}
        </g>
      )}
      {slug === "ups" && (
        <g {...p}>
          <path d="M4 20 Q10 4 16 18 Q20 8 24 16" />
          <path d="M4 24 Q14 20 24 24" opacity="0.5" />
          <circle cx="4" cy="20" r="1.8" />
          <circle cx="24" cy="16" r="1.8" />
        </g>
      )}
      {slug === "apollo" && (
        <g {...p}>
          {[[5, 14], [10, 9], [15, 12], [20, 6]].map(([x, y]) => (
            <path key={x} d={`M${x} 23 V${y}`} strokeWidth="2.6" opacity="0.8" />
          ))}
          <path d="M3 18 Q8 6 14 16 T25 12" opacity="0.6" />
        </g>
      )}
    </svg>
  );
}

type Phase = "idle" | "opening" | "open" | "closing";

const noSubscribe = () => () => {};
const subscribeTheme = (cb: () => void) => {
  const mo = new MutationObserver(cb);
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => mo.disconnect();
};

export default function ExperienceUniverse() {
  const [control] = useState<FieldControl>(() => ({ target: "sphere", hover: null, point: null, pulse: 0, immersive: false, frame: null, frameOpen: null, section: 0, reduce: false }));
  const root = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const cards = useRef<Partial<Record<CaseSlug, HTMLAnchorElement | null>>>({});
  // Client-only facts, hydration-safe: the server snapshot renders the cards with no canvas yet.
  const gl = useSyncExternalStore(noSubscribe, getGl, () => "pending" as const);
  const quality = useSyncExternalStore(noSubscribe, getQuality, () => null);
  const light = useSyncExternalStore(subscribeTheme, () => document.documentElement.dataset.theme === "light", () => false);
  const [near, setNear] = useState(false);
  const [visible, setVisible] = useState(false);
  const [selected, setSelected] = useState<CaseSlug | null>(null);
  const [open, setOpen] = useState<CaseSlug | null>(null);
  const [phase, setPhase] = useState<Phase>("idle");
  const [from, setFrom] = useState<{ t: number; r: number; b: number; l: number } | null>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const pushed = useRef(false);
  const panel = useRef<HTMLDivElement>(null);
  // Narrow screens: the formation has a band above the title until reading starts, then dims behind the text.
  const [scrolled, setScrolled] = useState(false);
  const scrolledRef = useRef(false);
  const back = useRef<HTMLButtonElement>(null);

  const later = (ms: number, fn: () => void) => timers.current.push(setTimeout(fn, ms));
  const reduce = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  useEffect(() => {
    control.reduce = reduce();
    const list = timers.current;
    return () => list.forEach(clearTimeout);
  }, [control]);

  // Mount the canvas as the section approaches; render only while it (or an open case study) is on screen.
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const approach = new IntersectionObserver(([e]) => e.isIntersecting && setNear(true), { rootMargin: "800px 0px" });
    const seen = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { rootMargin: "120px 0px" });
    approach.observe(el);
    seen.observe(el);
    return () => {
      approach.disconnect();
      seen.disconnect();
    };
  }, []);
  const active = visible || open !== null;
  useEffect(() => {
    // The hero's neural core pauses while this particle system is the one on screen.
    document.documentElement.classList.toggle("xp-active", active);
    return () => document.documentElement.classList.remove("xp-active");
  }, [active]);

  // Geometry for the field, in page pixels (document coordinates), so it holds while the canvas moves or resizes.
  const centreOf = (slug: CaseSlug) => {
    const card = cards.current[slug];
    if (!card) return null;
    const a = card.getBoundingClientRect();
    return { x: a.left + a.width / 2 + window.scrollX, y: a.top + a.height / 2 + window.scrollY };
  };

  useEffect(() => {
    const rt = root.current;
    if (!rt) return;
    const page = (el: Element) => {
      const r = el.getBoundingClientRect();
      return { x: r.left + window.scrollX, y: r.top + window.scrollY, w: r.width, h: r.height };
    };
    // The sphere's place: the space the cards leave free (wide layout), or the stage above the cards.
    const measure = () => {
      const st = stage.current;
      if (!st || st.classList.contains("is-immersive")) return; // the in-section layout exists only while closed
      const s = page(st);
      let f = { x: s.x + 16, y: s.y + 16, w: s.w - 32, h: s.h - 32 };
      const [a, c, e] = [1, 3, 5].map((k) => rt.querySelector(`.xp-slot-${k}`));
      if (window.innerWidth >= 1100 && a && c && e) {
        const A = page(a);
        const C = page(c);
        const E = page(e);
        f = { x: A.x + A.w + 28, y: A.y + 8, w: C.x - (A.x + A.w) - 56, h: E.y - A.y - 36 };
      }
      control.frame = f;
      control.wake?.();
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(rt);
    const onResize = () => (api.current.open ? api.current.measureOpen() : measure());
    window.addEventListener("resize", onResize);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", onResize);
    };
  }, [control]);

  /** Beside the reading column on wide screens; otherwise in a band above the title, dimmed once reading starts. */
  const measureOpen = () => {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const x0 = window.scrollX;
    const y0 = window.scrollY;
    const col = Math.min(880, vw * 0.6); // .xp-content's width at this size (globals.css)
    const band = Math.min(vh * 0.36, 340); // --xp-band (globals.css)
    control.frameOpen =
      vw >= 1200
        ? { x: x0 + col + 24, y: y0 + 96, w: vw - col - 64, h: vh - 128 }
        : scrolledRef.current
          ? { x: x0 + 16, y: y0 + 80, w: vw - 32, h: vh - 96, dim: true }
          : { x: x0 + 16, y: y0 + 76, w: vw - 32, h: band * 0.9 };
    control.wake?.();
  };

  const onPanelScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const sc = e.currentTarget.scrollTop > 80;
    if (sc === scrolledRef.current) return;
    scrolledRef.current = sc;
    setScrolled(sc);
    measureOpen();
  };

  const hover = (slug: CaseSlug | null) => {
    if (slug) void loadBody();
    if (selected) return;
    control.hover = slug;
    control.point = slug ? centreOf(slug) : null;
    control.wake?.();
  };

  const lockPage = (on: boolean) => {
    const lenis = (window as Window & { __lenis?: { stop: () => void; start: () => void } }).__lenis;
    document.documentElement.classList.toggle("xp-open", on);
    if (on) lenis?.stop();
    else lenis?.start();
    for (const sel of ["#main", "header"]) {
      const el = document.querySelector<HTMLElement>(sel);
      if (el) el.inert = on;
    }
  };

  const openCase = (slug: CaseSlug, opts: { push?: boolean } = {}) => {
      timers.current.forEach(clearTimeout);
      timers.current = [];
      const card = cards.current[slug];
      const r = card?.getBoundingClientRect();
      const fast = reduce();
      setSelected(slug);
      control.hover = slug;
      control.point = centreOf(slug);
      control.pulse = 1;
      control.wake?.();
      const go = () => {
        control.target = slug;
        control.wake?.();
        later(fast ? 0 : 260, () => {
          setFrom(r ? { t: r.top, r: window.innerWidth - r.right, b: window.innerHeight - r.bottom, l: r.left } : null);
          setOpen(slug);
          setPhase("opening");
          scrolledRef.current = false;
          setScrolled(false);
          measureOpen();
          control.immersive = true;
          control.section = 0;
          lockPage(true);
          if (opts.push !== false) {
            history.pushState({ xp: slug }, "", `#experience-${slug}`);
            pushed.current = true;
          }
          later(fast ? 0 : 40, () => setPhase("open"));
        });
      };
      if (fast) go();
      else later(160, go);
  };

  const closeCase = (opts: { fromPop?: boolean } = {}) => {
      if (!open) return;
      const slug = open;
      const fast = reduce();
      const card = cards.current[slug];
      const r = card?.getBoundingClientRect();
      if (r) setFrom({ t: r.top, r: window.innerWidth - r.right, b: window.innerHeight - r.bottom, l: r.left });
      setPhase("closing");
      control.immersive = false;
      control.target = "sphere";
      control.section = 0;
      control.wake?.();
      if (!opts.fromPop && pushed.current) {
        pushed.current = false;
        history.back();
      }
      later(fast ? 0 : 620, () => {
        setOpen(null);
        setPhase("idle");
        setSelected(null);
        control.hover = null;
        control.point = null;
        lockPage(false);
        card?.focus({ preventScroll: true });
      });
  };

  const switchCase = (slug: CaseSlug) => {
    setOpen(slug);
    setSelected(slug);
    control.target = slug;
    control.hover = slug;
    control.section = 0;
    control.pulse = 1;
    control.wake?.();
    history.replaceState({ xp: slug }, "", `#experience-${slug}`);
    panel.current?.scrollTo({ top: 0 });
    back.current?.focus({ preventScroll: true });
  };

  // Effects reach the latest handlers through this ref (they are plain functions recreated each render).
  const api = useRef({ openCase, closeCase, switchCase, measureOpen, open });
  useLayoutEffect(() => {
    api.current = { openCase, closeCase, switchCase, measureOpen, open };
  });

  // Deep links (#experience-<slug>) and the browser's back/forward buttons.
  useEffect(() => {
    const fromHash = () => {
      const m = location.hash.match(/^#experience-([a-z-]+)$/);
      const slug = m && ORDER.includes(m[1] as CaseSlug) ? (m[1] as CaseSlug) : null;
      return slug;
    };
    const onPop = () => {
      const slug = fromHash();
      const { open: cur, openCase: o, closeCase: cl, switchCase: sw } = api.current;
      if (slug && slug !== cur) {
        pushed.current = false;
        if (cur) sw(slug);
        else o(slug, { push: false });
      } else if (!slug && cur) cl({ fromPop: true });
    };
    window.addEventListener("popstate", onPop);
    const initial = fromHash();
    let t: ReturnType<typeof setTimeout> | undefined;
    if (initial) {
      root.current?.scrollIntoView({ block: "center" });
      t = setTimeout(() => api.current.openCase(initial, { push: false }), 300);
    }
    return () => {
      window.removeEventListener("popstate", onPop);
      clearTimeout(t);
    };
  }, []);

  // Inside the case study: Escape closes, focus starts on Back, the formation follows the section in view.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && api.current.closeCase();
    window.addEventListener("keydown", onKey);
    if (phase === "open") back.current?.focus({ preventScroll: true });
    const el = panel.current;
    let io: IntersectionObserver | null = null;
    if (el) {
      io = new IntersectionObserver(
        (entries) => {
          for (const e of entries) if (e.isIntersecting) control.section = Number((e.target as HTMLElement).dataset.caseSection) || 0;
          control.wake?.();
        },
        { root: el, rootMargin: "-40% 0px -50% 0px" },
      );
      el.querySelectorAll("[data-case-section]").forEach((s) => io!.observe(s));
    }
    return () => {
      window.removeEventListener("keydown", onKey);
      io?.disconnect();
    };
  }, [open, phase, control]);

  const onCardClick = (e: React.MouseEvent<HTMLAnchorElement>, slug: CaseSlug) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return; // new tab etc. keeps the link
    e.preventDefault();
    openCase(slug);
  };

  const c = open ? bySlug(open) : null;
  const idx = open ? ORDER.indexOf(open) : -1;
  const prev = idx > 0 ? ORDER[idx - 1] : null;
  const next = idx >= 0 && idx < ORDER.length - 1 ? ORDER[idx + 1] : null;
  const expanded = phase === "open";
  const clip = from && !expanded ? `inset(${from.t}px ${from.r}px ${from.b}px ${from.l}px round 20px)` : "inset(0px 0px 0px 0px round 0px)";

  return (
    <div ref={root} className="xp" data-selected={selected ?? undefined}>
      <div ref={stage} className={`xp-stage ${open ? "is-immersive" : ""} ${phase === "closing" ? "is-closing" : ""}`} aria-hidden="true">
        {/* While a case study opens, an opaque backdrop grows with the card (same clip as the panel), under the canvas. */}
        {open && <div className="xp-backdrop" style={{ clipPath: clip }} />}
        {gl === "on" && near && quality && <ExperienceField control={control} quality={quality} active={active} light={light} />}
        {gl === "off" && (
          <div className="xp-fallback">
            <SphereFallback />
          </div>
        )}
      </div>

      <p className="sr-only" id="xp-help">
        Five professional case studies, oldest first. Each opens in place; press Escape to return.
      </p>
      <ol className="xp-cards" aria-describedby="xp-help">
        {ORDER.map((slug, k) => {
          const cs = bySlug(slug);
          return (
            <li key={slug} className={`xp-slot xp-slot-${k + 1}`}>
              <a
                ref={(el) => {
                  cards.current[slug] = el;
                }}
                href={`${BASE}/experience/${slug}/`}
                className={`xp-card glass ${selected === slug ? "is-selected" : ""}`}
                data-glass="refract"
                style={{ "--xp-a": ACCENT[slug] } as React.CSSProperties}
                onPointerEnter={() => hover(slug)}
                onPointerLeave={() => hover(null)}
                onFocus={() => hover(slug)}
                onBlur={() => hover(null)}
                onClick={(e) => onCardClick(e, slug)}
              >
                <span className="xp-card-top">
                  <Glyph slug={slug} />
                  <span className="t-data whitespace-nowrap text-paper-dim">{years(cs)}</span>
                </span>
                <span className="xp-title">{cs.card.title}</span>
                <span className="xp-role">
                  <span className="xp-company">{cs.company}</span> · {cs.role}
                </span>
                <span className="xp-desc">{cs.lead}</span>
                <span className="xp-tech">
                  {cs.card.tech.map((t) => (
                    <span key={t} className="proj-chip t-data">
                      {t}
                    </span>
                  ))}
                </span>
                <span className="xp-open t-data">
                  Open case study <ArrowRight />
                </span>
              </a>
            </li>
          );
        })}
      </ol>

      {c &&
        createPortal(
          <div className={`xp-overlay case case-${c.slug}`} style={{ "--case-a": c.palette.a, "--case-b": c.palette.b } as React.CSSProperties} role="dialog" aria-modal="true" aria-labelledby="xp-title">
            <div ref={panel} className={`xp-panel ${expanded ? "is-open" : ""} ${phase === "closing" ? "is-closing" : ""} ${scrolled ? "is-scrolled" : ""}`} style={{ clipPath: clip }} onScroll={onPanelScroll}>
              <div className="xp-bar glass glass--bar">
                <button ref={back} type="button" className="btn" onClick={() => closeCase()}>
                  <ArrowLeft /> Back to Experience
                </button>
                <span className="t-data hidden text-paper-dim sm:inline">
                  {nth(c.slug)} / 0{ORDER.length} · {c.company}
                </span>
                <span className="flex gap-2">
                  <button type="button" className="btn" disabled={!prev} onClick={() => prev && switchCase(prev)} aria-label={prev ? `Previous: ${bySlug(prev).company}` : "No previous case study"}>
                    <ArrowLeft />
                  </button>
                  <button type="button" className="btn" disabled={!next} onClick={() => next && switchCase(next)} aria-label={next ? `Next: ${bySlug(next).company}` : "No next case study"}>
                    <ArrowRight />
                  </button>
                </span>
              </div>
              <div key={c.slug} className="xp-content">
                <header className="wrap pt-14 pb-6">
                  <p className="t-label">
                    <span className="case-accent-text">{nth(c.slug)}</span> · {c.company} · {years(c)}
                  </p>
                  <h2 id="xp-title" className="case-title mt-4">
                    {c.title}
                  </h2>
                  <p className="t-lead mt-6 max-w-[52ch] text-paper-dim">{c.lead}</p>
                  <dl className="case-meta glass mt-10">
                    {[
                      ["Role", c.role],
                      ["Duration", c.dates],
                      ["Industry", c.industry],
                      ["Focus", c.focus],
                      ["Cloud", c.cloud],
                      ["Company", c.company],
                    ].map(([k2, v]) => (
                      <div key={k2}>
                        <dt className="t-label">{k2}</dt>
                        <dd className="mt-1.5">{v}</dd>
                      </div>
                    ))}
                  </dl>
                </header>
                <CaseBody c={c} />
                <nav aria-label="Case studies" className="wrap grid gap-4 pb-20 md:grid-cols-2">
                  <button type="button" className="case-next glass text-left" onClick={() => (prev ? switchCase(prev) : closeCase())}>
                    <span className="t-label inline-flex items-center gap-2">
                      <ArrowLeft /> {prev ? `Previous · ${nth(prev)}` : "Back"}
                    </span>
                    <span className="t-heading mt-3 block">{prev ? bySlug(prev).company : "Experience"}</span>
                  </button>
                  <button type="button" className="case-next glass md:text-right" onClick={() => (next ? switchCase(next) : closeCase())}>
                    <span className="t-label inline-flex items-center gap-2 md:justify-end">
                      {next ? `Next · ${nth(next)}` : "Back"} <ArrowRight />
                    </span>
                    <span className="t-heading mt-3 block">{next ? bySlug(next).company : "Experience"}</span>
                  </button>
                </nav>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
