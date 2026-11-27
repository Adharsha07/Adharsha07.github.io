"use client";

import { useEffect, useRef } from "react";
import { DotSphere, easeOutCubic, hexToRgb } from "@/lib/dotSphere";

type Props = {
  className?: string;
  /** Points on the sphere. */
  count?: number;
  edges?: boolean;
  seed?: number;
  /** Lean the front dots toward the violet accent instead of paper. */
  violet?: boolean;
  spin?: number;
  /** Halo strength (small badges read better with less). */
  glow?: number;
  /** Dot size multiplier. */
  dotScale?: number;
};

/**
 * A small animated dotted sphere (Canvas 2D, shared renderer with the hero and the cursor). It forms once when
 * first seen, then keeps spinning; it only draws while on screen, and shows one still frame under reduced motion.
 */
export default function SphereBadge({
  className = "",
  count = 90,
  edges = false,
  seed = 5,
  violet = false,
  spin = 0.8,
  glow = 1,
  dotScale = 1,
}: Props) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const sphere = new DotSphere({ count, edges, seed });
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const colors = { signal: hexToRgb("#46e3ff"), accent: hexToRgb("#e6eeff"), light: false };
    const readColors = () => {
      const cs = getComputedStyle(document.documentElement);
      colors.signal = hexToRgb(cs.getPropertyValue("--signal"));
      colors.accent = hexToRgb(cs.getPropertyValue(violet ? "--signal-2" : "--paper"), [230, 238, 255]);
      colors.light = document.documentElement.dataset.theme === "light";
    };
    readColors();
    const mo = new MutationObserver(() => {
      readColors();
      if (reduce) draw(performance.now());
    });
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

    const fit = () => {
      const r = canvas.getBoundingClientRect();
      canvas.width = Math.max(1, Math.round(r.width * dpr));
      canvas.height = Math.max(1, Math.round(r.height * dpr));
    };
    fit();

    let start = 0;
    const draw = (now: number) => {
      const W = canvas.width;
      const H = canvas.height;
      ctx.clearRect(0, 0, W, H);
      sphere.draw(ctx, {
        cx: W / 2,
        cy: H / 2,
        R: Math.min(W, H) * 0.3,
        rotY: reduce ? 0.6 : (now / 1000) * spin,
        rotX: 0.4,
        intro: reduce ? 1 : easeOutCubic((now - start) / 1800),
        burst: 0,
        color: colors.signal,
        highlight: colors.accent,
        light: colors.light,
        dot: Math.max(1, Math.min(W, H) / 120) * (edges ? 1.1 : 1) * dotScale,
        edgeAlpha: edges ? (colors.light ? 0.34 : 0.24) : 0,
        glow,
      });
    };

    let raf = 0;
    let visible = false;
    const loop = (now: number) => {
      draw(now);
      if (visible && !reduce) raf = requestAnimationFrame(loop);
    };
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible) {
        if (!start) start = performance.now();
        cancelAnimationFrame(raf);
        raf = requestAnimationFrame(loop);
      }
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
  }, [count, edges, seed, violet, spin, glow, dotScale]);

  return <canvas ref={ref} className={className} aria-hidden="true" />;
}
