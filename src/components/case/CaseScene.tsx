"use client";

import { useEffect, useRef } from "react";
import type { SceneId } from "@/content/caseStudies";
import { hexToRgb } from "@/lib/dotSphere";
import { SCENES } from "@/lib/caseScenes";

/**
 * The case study's industry graphic (lib/caseScenes.ts). Draws only while on screen, leans slightly toward the
 * pointer, and renders one still frame under reduced motion.
 */
export default function CaseScene({ scene, a, b, className = "" }: { scene: SceneId; a: string; b: string; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const draw = SCENES[scene]();
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const colors = { a: hexToRgb(a), b: hexToRgb(b), paper: hexToRgb("#e6eeff"), light: false };
    const readTheme = () => {
      const cs = getComputedStyle(document.documentElement);
      colors.paper = hexToRgb(cs.getPropertyValue("--paper"), [230, 238, 255]);
      colors.light = document.documentElement.dataset.theme === "light";
    };
    readTheme();
    const fit = () => {
      const r = canvas.getBoundingClientRect();
      canvas.width = Math.max(1, Math.round(r.width * dpr));
      canvas.height = Math.max(1, Math.round(r.height * dpr));
    };
    fit();
    const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
    const onMove = (e: PointerEvent) => {
      pointer.tx = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.ty = (e.clientY / window.innerHeight) * 2 - 1;
    };
    const start = performance.now();
    const frame = (now: number) => {
      pointer.x += (pointer.tx - pointer.x) * 0.05;
      pointer.y += (pointer.ty - pointer.y) * 0.05;
      const t = reduce ? 6 : (now - start) / 1000;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.scale(dpr, dpr);
      draw(ctx, canvas.width / dpr, canvas.height / dpr, t, pointer.x, pointer.y, colors);
    };
    let raf = 0;
    let visible = false;
    const loop = (now: number) => {
      frame(now);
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
      frame(performance.now());
    });
    ro.observe(canvas);
    const mo = new MutationObserver(() => {
      readTheme();
      if (reduce) frame(performance.now());
    });
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    if (!reduce) window.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      mo.disconnect();
      window.removeEventListener("pointermove", onMove);
    };
  }, [scene, a, b]);

  return <canvas ref={ref} className={className} aria-hidden="true" />;
}
