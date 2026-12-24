"use client";

import { useEffect, useRef } from "react";
import { clamp01 } from "@/lib/burst";
import { easeOutCubic, hexToRgb } from "@/lib/dotSphere";
import { ParticleForm, type FormId } from "@/lib/particleForms";

/**
 * A project's particle form (see lib/particleForms.ts). Scroll drives it: it condenses as its project arrives,
 * holds while the project is read, and bursts as the project scrolls away. The canvas is larger than the layout box
 * so the burst has room; it only draws while on screen, and shows one still frame under reduced motion.
 */
export default function ProjectVisual({ form, className = "", open }: { form: FormId; className?: string; open?: boolean }) {
  const box = useRef<HTMLSpanElement>(null);
  const ref = useRef<HTMLCanvasElement>(null);
  // When `open` is given, a click drives the burst (the form bursts to reveal the details) instead of scroll.
  const openRef = useRef(open);
  useEffect(() => {
    openRef.current = open;
  }, [open]);

  useEffect(() => {
    const el = box.current;
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!el || !canvas || !ctx) return;
    const shape = new ParticleForm(form);
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const wide = window.matchMedia("(min-width: 768px)");
    const column = el.parentElement; // the sticky column on tablet and desktop
    let stickyTop = 0;

    const colors = { signal: hexToRgb("#46e3ff"), accent: hexToRgb("#9d8cff"), paper: hexToRgb("#e6eeff"), light: false };
    const readColors = () => {
      // The card sets its own colour (--pc); elsewhere the theme's signal colour.
      const cs = getComputedStyle(el);
      colors.signal = hexToRgb(cs.getPropertyValue("--pc").trim() || cs.getPropertyValue("--signal"));
      colors.accent = hexToRgb(cs.getPropertyValue("--signal-2"), [157, 140, 255]);
      colors.paper = hexToRgb(cs.getPropertyValue("--paper"), [230, 238, 255]);
      colors.light = document.documentElement.dataset.theme === "light";
    };
    readColors();

    const fit = () => {
      const r = canvas.getBoundingClientRect();
      canvas.width = Math.max(1, Math.round(r.width * dpr));
      canvas.height = Math.max(1, Math.round(r.height * dpr));
      stickyTop = column ? parseFloat(getComputedStyle(column).top) || 0 : 0;
    };
    fit();

    const formation = (r: DOMRect) => {
      if (reduce) return { arrive: 1, burst: 0 };
      const vh = window.innerHeight;
      const arrive = clamp01((vh * 0.98 - r.top) / (vh * 0.32));
      // Hold while the form is on screen; burst as it rises past the top fifth of the viewport, finishing when it
      // is about half off the top. On tablet and desktop the form sits in a sticky column, so the start is kept
      // above the point where that column sticks: the form never bursts while its project is still being read.
      let start = vh * 0.2;
      if (wide.matches && column) start = Math.min(start, stickyTop + (r.top - column.getBoundingClientRect().top) - 30);
      const burst = clamp01((start - r.top) / (start + r.height * 0.45));
      if (openRef.current !== undefined) return { arrive: easeOutCubic(arrive), burst: openRef.current ? 1 : 0 };
      return { arrive: easeOutCubic(arrive), burst };
    };

    let burst = 0;
    const draw = (now: number) => {
      const W = canvas.width;
      const H = canvas.height;
      // One layout read per frame for the box (plus the column's, on tablet and desktop).
      const boxR = el.getBoundingClientRect();
      const f = formation(boxR);
      // Ease toward the scroll target so a jump (anchor link, keyboard) still plays as a burst.
      burst += (f.burst - burst) * (openRef.current !== undefined ? 0.1 : 0.22);
      if (Math.abs(f.burst - burst) < 0.001) burst = f.burst;
      const R = Math.min(boxR.width, boxR.height) * dpr * 0.4;
      ctx.clearRect(0, 0, W, H);
      shape.draw(ctx, {
        cx: W / 2,
        cy: H / 2,
        R,
        t: reduce ? 2.2 : now / 1000,
        arrive: f.arrive,
        burst,
        color: colors.signal,
        accent: colors.accent,
        highlight: colors.paper,
        light: colors.light,
        dot: Math.max(1, (Math.min(boxR.width, boxR.height) * dpr) / 140),
        glow: 1,
        reach: Math.min(W, H) / 2 / R,
      });
    };

    const mo = new MutationObserver(() => {
      readColors();
      if (reduce) draw(performance.now());
    });
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

    let raf = 0;
    let visible = false;
    const loop = (now: number) => {
      draw(now);
      if (visible && !reduce) raf = requestAnimationFrame(loop);
    };
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      cancelAnimationFrame(raf);
      if (visible) raf = requestAnimationFrame(loop);
    });
    io.observe(canvas);
    const ro = new ResizeObserver(() => {
      fit();
      draw(performance.now());
    });
    ro.observe(canvas);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      mo.disconnect();
    };
  }, [form]);

  return (
    <span ref={box} className={`project-visual ${className}`} aria-hidden="true">
      <canvas ref={ref} />
    </span>
  );
}
