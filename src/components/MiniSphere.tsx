"use client";

import { useEffect, useRef } from "react";
import { DotSphere, easeOutCubic, hexToRgb } from "@/lib/dotSphere";

/**
 * Animated sphere for phones and for browsers without WebGL: Canvas 2D, no Three.js (a few KB of JS).
 * It condenses from a scattered cloud on load, spins slowly, and bursts apart as the visitor scrolls on.
 * Fills its parent box (.sphere-fallback), so it sits exactly where the static SVG was.
 */
export default function MiniSphere({ onReady }: { onReady?: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const sphere = new DotSphere({ count: 300, edges: true, seed: 11 });
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const colors = { signal: hexToRgb("#46e3ff"), paper: hexToRgb("#e6eeff"), light: false };
    const readColors = () => {
      const cs = getComputedStyle(document.documentElement);
      colors.signal = hexToRgb(cs.getPropertyValue("--signal"));
      colors.paper = hexToRgb(cs.getPropertyValue("--paper"), [230, 238, 255]);
      colors.light = document.documentElement.dataset.theme === "light";
    };
    readColors();
    const mo = new MutationObserver(readColors);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

    const fit = () => {
      const r = canvas.getBoundingClientRect();
      canvas.width = Math.round(r.width * dpr);
      canvas.height = Math.round(r.height * dpr);
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(canvas);

    // Joins after the static sphere has ignited (globals.css): start as far into the arrival as the page is old.
    const start = performance.now() - Math.min(2.3, Math.max(0, (performance.now() / 1000 - 0.5) * 2.2)) * 1000;
    let raf = 0;
    let frame = 0;
    let told = false;
    let burst = 0;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (document.documentElement.classList.contains("xp-active")) return; // the Experience field is on screen
      const scroll = window.scrollY / window.innerHeight;
      // Far down the page the sphere is a faint backdrop: draw at a third of the rate to save battery.
      if (scroll > 2 && frame++ % 3) return;
      const t = (now - start) / 1000;
      // Same release as the WebGL hero: the first half-screen of scrolling bursts the sphere outward.
      const target = Math.min(1, Math.max(0, (scroll - 0.05) / 0.5));
      burst += (target - burst) * 0.2;
      if (Math.abs(target - burst) < 0.001) burst = target;
      const W = canvas.width;
      const H = canvas.height;
      ctx.clearRect(0, 0, W, H);
      sphere.draw(ctx, {
        cx: W / 2,
        cy: H / 2,
        R: (W / 1.6) * 0.46, // canvas is 1.6× the sphere box so the halo isn't clipped
        rotY: t * 0.22,
        rotX: 0.35,
        intro: easeOutCubic(t / 2.4),
        burst,
        color: colors.signal,
        highlight: colors.paper,
        light: colors.light,
        dot: 1.25 * dpr,
        edgeAlpha: colors.light ? 0.32 : 0.22,
        glow: 1,
        reach: 1.7, // the canvas edge, in sphere radii (canvas is 1.6× the box)
      });
      if (!told) {
        told = true;
        onReady?.();
      }
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      mo.disconnect();
    };
  }, [onReady]);

  return <canvas ref={ref} className="mini-sphere" aria-hidden="true" />;
}
