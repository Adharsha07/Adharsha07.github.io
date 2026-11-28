"use client";

import Lenis from "lenis";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Close, Menu } from "./Icons";
import { LAYERS } from "@/lib/lattice";

type WindowWithLenis = Window & { __lenis?: Lenis };

/** Scroll to a section, through Lenis when it is running. */
export function scrollToSection(id: string) {
  const el = document.getElementById(id);
  if (!el) return;
  const lenis = (window as WindowWithLenis).__lenis;
  if (lenis) {
    lenis.resize(); // the page height may have changed while the menu locked scrolling
    lenis.scrollTo(el, { offset: -56 });
  }
  else el.scrollIntoView({ block: "start" });
  history.replaceState(null, "", `#${id}`);
}

/** Smooth scrolling (Lenis). Skipped under reduced motion. */
export function MotionRuntime() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const lenis = new Lenis({ anchors: { offset: -64 }, lerp: 0.12 });
    (window as WindowWithLenis).__lenis = lenis;
    let raf = 0;
    const loop = (t: number) => {
      lenis.raf(t);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      lenis.destroy();
      delete (window as WindowWithLenis).__lenis;
    };
  }, []);
  return null;
}

function subscribeTheme(cb: () => void) {
  const mo = new MutationObserver(cb);
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => mo.disconnect();
}
const readTheme = () => (document.documentElement.dataset.theme === "light" ? "light" : "dark");

export function ThemeToggle() {
  const theme = useSyncExternalStore(subscribeTheme, readTheme, () => "dark" as const);
  const toggle = () => {
    const next = theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem("theme", next);
    } catch {}
  };
  return (
    <button
      type="button"
      onClick={toggle}
      className="t-label inline-flex min-h-11 items-center gap-2 px-2 hover:text-paper"
      aria-label={`${theme === "dark" ? "Dark" : "Silver"} theme, switch to ${theme === "dark" ? "silver" : "dark"}`}
    >
      <span aria-hidden className="inline-block size-2.5 border border-current" style={{ background: theme === "light" ? "currentColor" : "transparent" }} />
      {theme === "dark" ? "Dark" : "Silver"}
    </button>
  );
}

const NAV = [
  { id: "pretraining", label: "Experience" },
  { id: "attention", label: "Expertise" },
  { id: "agents", label: "Systems" },
  { id: "inference", label: "Projects" },
  { id: "output", label: "Contact" },
];

const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

/**
 * Site navigation. On the home page links scroll to its sections; on a sub-page (`context` set, e.g. a case study)
 * they go back to those sections on the home page, and the indicator names the page instead of the current layer.
 */
export function Nav({ name, context }: { name: string; context?: string }) {
  const home = !context;
  const href = (id: string) => (home ? `#${id}` : `${BASE}/#${id}`);
  const [current, setCurrent] = useState(0);
  const [open, setOpen] = useState(false);
  const menuBtn = useRef<HTMLButtonElement>(null);
  const firstLink = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    if (!open) return;
    const trigger = menuBtn.current;
    firstLink.current?.focus();
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
      trigger?.focus();
    };
  }, [open]);
  useEffect(() => {
    if (!home) return;
    const secs = Array.from(document.querySelectorAll<HTMLElement>("[data-layer]"));
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) setCurrent(Number((e.target as HTMLElement).dataset.layer));
        });
      },
      { rootMargin: "-45% 0px -50% 0px" },
    );
    secs.forEach((s) => io.observe(s));
    return () => io.disconnect();
  }, [home]);
  return (
    <header data-glass="refract" className="site-header glass glass--bar no-print fixed inset-x-0 top-0 z-40 !border-x-0 !border-t-0 border-b">
      <nav className="wrap flex h-14 items-center justify-between gap-4" aria-label="Primary">
        <a href={home ? "#input" : `${BASE}/`} className="t-data flex min-h-11 items-center gap-3 text-paper no-underline">
          <span className="whitespace-nowrap font-medium">{name}</span>
          {home ? (
            <span className="hidden whitespace-nowrap text-paper-dim sm:inline" aria-live="polite">
              <span className="text-signal">L{current}</span> · {LAYERS[current]}
            </span>
          ) : (
            <span className="hidden whitespace-nowrap text-paper-dim sm:inline">{context}</span>
          )}
        </a>
        <div className="flex items-center gap-1">
          <ul className="hidden items-center gap-1 lg:flex">
            {NAV.map((n) => {
              const idx = LAYERS.indexOf(n.id as (typeof LAYERS)[number]);
              const active = idx === current;
              return (
                <li key={n.id}>
                  <a
                    href={href(n.id)}
                    aria-current={home && active ? "location" : undefined}
                    className={`t-label inline-flex min-h-11 items-center px-3 no-underline transition-colors hover:text-paper ${active ? "text-paper" : ""}`}
                  >
                    {n.label}
                  </a>
                </li>
              );
            })}
          </ul>
          <ThemeToggle />
          <button
            ref={menuBtn}
            type="button"
            className="t-label inline-flex min-h-11 items-center gap-2 px-2 hover:text-paper lg:hidden"
            aria-expanded={open}
            aria-controls="mobile-menu"
            onClick={() => setOpen(true)}
          >
            <Menu />
            Menu
          </button>
        </div>
      </nav>
      {open && (
        <div id="mobile-menu" role="dialog" aria-modal="true" aria-label="Sections" className="fixed inset-0 z-50 flex flex-col bg-ink lg:hidden">
          <div className="wrap flex h-14 w-full items-center justify-between border-b border-rule/60">
            <span className="t-data font-medium text-paper">{name}</span>
            <button type="button" onClick={() => setOpen(false)} className="t-label inline-flex min-h-11 items-center gap-2 px-2 hover:text-paper">
              <Close />
              Close
            </button>
          </div>
          <ul className="wrap mt-6 grid w-full gap-1">
            {NAV.map((n, i) => (
              <li key={n.id} className="border-b border-rule">
                <a
                  ref={i === 0 ? firstLink : undefined}
                  href={href(n.id)}
                  onClick={(e) => {
                    if (!home) return; // a normal navigation back to the home page
                    e.preventDefault();
                    setOpen(false);
                    // Wait for the menu to unmount and the page to unlock before scrolling.
                    requestAnimationFrame(() => requestAnimationFrame(() => scrollToSection(n.id)));
                  }}
                  className="flex min-h-16 items-baseline justify-between py-3 no-underline"
                >
                  <span className="t-heading">{n.label}</span>
                  <span className="t-data text-paper-dim">L{LAYERS.indexOf(n.id as (typeof LAYERS)[number])}</span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}
    </header>
  );
}

export function LayerHeader({ index, name, shape }: { index: number; name: string; shape: string }) {
  return (
    <div className="flex items-center gap-4 pt-7 pb-5">
      <span className="t-label">
        <span className="text-signal">L{index}</span> · {name}
      </span>
      <span className="h-px flex-1 bg-rule" aria-hidden />
      <span className="t-data hidden text-paper-dim sm:inline">{shape}</span>
    </div>
  );
}
